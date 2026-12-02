const $=id=>document.getElementById(id);
let imageFile, previewURL, preparing=false, busy=false;
const MAX=3*1024*1024;
async function compress(file){
  const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
  const canvas=document.createElement('canvas');let scale=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
  try{for(let attempt=0;attempt<12;attempt++){
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const context=canvas.getContext('2d');context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',Math.max(.45,.9-attempt*.05)));
    if(blob && blob.size<=MAX)return new File([blob],'product.jpg',{type:'image/jpeg'});
    scale*=.8;
  }throw new Error('图片压缩失败，请换一张图片');}finally{bitmap.close();}
}
$('file').addEventListener('change',async()=>{
  const file=$('file').files[0];if(!file)return;preparing=true;imageFile=null;$('generate').disabled=true;
  $('upload-status').textContent='正在处理商品照片…';
  try{imageFile=await compress(file);if(previewURL)URL.revokeObjectURL(previewURL);previewURL=URL.createObjectURL(imageFile);const img=new Image();img.src=previewURL;img.alt='待生成的商品图';$('preview').replaceChildren(img);$('upload-status').textContent=`商品图已就绪 · ${(imageFile.size/1024/1024).toFixed(2)} MB`;}
  catch(error){$('preview').replaceChildren();$('upload-status').textContent='无法读取照片，请转为 JPG、PNG 或 WebP 后重试。';}
  finally{preparing=false;$('generate').disabled=busy;}
});
function message(className,text){const el=document.createElement('div');el.className='message '+className;el.textContent=text;$('chat').append(el);return el;}
$('composer').addEventListener('submit',async event=>{
  event.preventDefault();if(busy||preparing)return;if(!imageFile){$('upload-status').textContent='请先上传一张商品图';return;}
  busy=true;$('generate').disabled=true;$('file').disabled=true;
  document.querySelector('.intro')?.remove();
  message('user',`${$('prompt').value||'为这件商品生成场景图'}\n${$('ratio').value} · ${$('scene').value} · ${$('count').value} 张`);
  const status=message('status','正在连接生成服务…');const answer=message('answer','');const wall=document.createElement('div');wall.className='wall';$('chat').append(wall);let text='',failed=false;const urls=new Set();
  const addImage=url=>{try{const parsed=new URL(url);if(!['https:','http:'].includes(parsed.protocol)||urls.has(url))return;}catch{return;}urls.add(url);const card=document.createElement('div');card.className='card';const img=new Image();img.src=url;img.alt=`生成的商品场景 ${urls.size}`;const link=document.createElement('a');link.href=url;link.textContent='下载图片';link.target='_blank';link.rel='noopener';link.download=`product-scene-${urls.size}.png`;link.onclick=async e=>{e.preventDefault();try{const res=await fetch(url);if(!res.ok)throw Error();const blob=await res.blob();const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=link.download;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);}catch{window.open(url,'_blank','noopener');}};card.append(img,link);wall.append(card);};
  try{
    const form=new FormData();form.set('file',imageFile);for(const key of ['ratio','scene','count','prompt'])form.set(key,$(key).value);
    const response=await fetch('/api/generate',{method:'POST',body:form});if(!response.ok){const error=await response.json();throw Error(error.error||'请求失败');}
    const reader=response.body.getReader();const decoder=new TextDecoder();let buffer='',completed=false;
    while(true){const {value,done}=await reader.read();buffer+=decoder.decode(value,{stream:!done});const blocks=buffer.split('\n\n');buffer=blocks.pop();for(const block of blocks){if(!block.startsWith('data:'))continue;const data=JSON.parse(block.slice(5));if(data.type==='status')status.textContent=data.text;if(data.type==='error')throw Error(data.text);if(data.type==='image')addImage(data.url);if(data.type==='answer'){text=data.replace?data.text:text+data.text;answer.textContent=text;for(const match of text.matchAll(/!\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/g))addImage(match[1]);}if(data.type==='done')completed=true;}if(done)break;}
    if(!completed)throw Error('连接中断，请重试');status.textContent=urls.size?`生成完成 · ${urls.size} 张图片`:'流程已结束，暂未返回图片。请查看下方回复。';
  }catch(error){failed=true;status.className='message error';status.textContent=error.message;}
  finally{busy=false;$('generate').disabled=preparing;$('file').disabled=false;status.scrollIntoView({behavior:'smooth',block:'center'});}
});
