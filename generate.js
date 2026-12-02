export const config = { maxDuration: 300 };
export async function handle(request) {
  if (request.method !== 'POST') return new Response('Method not allowed', {status:405});
  const key = process.env.DIFY_API_KEY;
  if (!key) return Response.json({error:'请先在服务端设置 DIFY_API_KEY'}, {status:503});
  const base = process.env.DIFY_API_URL || 'https://api.dify.ai/v1';
  let form;
  try { form = await request.formData(); } catch { return Response.json({error:'上传格式无效'}, {status:400}); }
  const file = form.get('file');
  const ratio = form.get('ratio'), scene = form.get('scene'), count = Number(form.get('count'));
  if (!(file instanceof File) || file.size > 3*1024*1024 || !file.type.startsWith('image/') || !['1:1','3:4','4:3','2:3','3:2','16:9','9:16'].includes(ratio) || !['两种都要','纯商品展示场景','人机交互场景'].includes(scene) || !Number.isInteger(count) || count<1 || count>4) return Response.json({error:'请检查商品图、尺寸、场景和数量'}, {status:400});
  const user = crypto.randomUUID();
  const encoder = new TextEncoder();
  const stream = new ReadableStream({async start(controller) {
    const emit = data => controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
    const heartbeat = setInterval(()=>emit({type:'heartbeat'}),15000);
    try {
      emit({type:'status',text:'正在上传商品图'});
      const upload = new FormData(); upload.set('file',file); upload.set('user',user);
      const uploaded = await fetch(`${base}/files/upload`,{method:'POST',headers:{Authorization:`Bearer ${key}`},body:upload,signal:AbortSignal.timeout(60000)});
      if (!uploaded.ok) throw new Error(`Dify 上传失败（${uploaded.status}）`);
      const image = await uploaded.json();
      emit({type:'status',text:'正在分析商品并生成场景'});
      const query = `请根据上传的商品图生成 ${count} 张商品场景图。图片比例：${ratio}。场景类型：${scene}。${scene==='两种都要'?'请兼顾纯商品展示场景和人机交互场景。':''} ${String(form.get('prompt')||'').slice(0,2000)} 请返回生成图片。`;
      const result = await fetch(`${base}/chat-messages`,{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({inputs:{product_image:{type:"image",transfer_method:"local_file",upload_file_id:image.id},ratio,scene,count},query,response_mode:'streaming',user,files:[{type:'image',transfer_method:'local_file',upload_file_id:image.id}]}),signal:AbortSignal.timeout(280000)});
      if (!result.ok) throw new Error(`Dify 生成失败（${result.status}）：${(await result.text()).slice(0,400)}`);
      const reader = result.body.getReader(); const decoder = new TextDecoder(); let buffer='';
      while (true) {
        const {value,done} = await reader.read(); buffer += decoder.decode(value,{stream:!done});
        const lines = buffer.split('\n'); buffer = lines.pop();
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          let event; try {event=JSON.parse(line.slice(5));} catch {continue;}
          if (event.event==='workflow_finished' && event.data?.status==='failed') throw new Error(event.data.error || 'Dify 工作流执行失败');
          if (event.event==='error') throw new Error(event.message||'Dify 生成失败');
          if (event.event==='node_started') emit({type:'status',text:`正在执行：${event.data?.title||'生成步骤'}`});
          if (['message','agent_message','message_replace'].includes(event.event)) emit({type:'answer',text:event.answer||'',replace:event.event==='message_replace'});
          if (event.event==='message_file' && event.type==='image') emit({type:'image',url:event.url});
        }
        if (done) break;
      }
      emit({type:'done'});
    } catch(error) {emit({type:'error',text:error.message});}
    finally {clearInterval(heartbeat);controller.close();}
  }});
  return new Response(stream,{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','X-Accel-Buffering':'no'}});
}
export default async function handler(req,res) {
  const {Readable}=await import('node:stream');
  const request=new Request('https://localhost/api/generate',{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Readable.toWeb(req),duplex:'half'}:{})});
  const response=await handle(request);
  res.writeHead(response.status,Object.fromEntries(response.headers));
  for await(const chunk of response.body) res.write(chunk);
  res.end();
}
