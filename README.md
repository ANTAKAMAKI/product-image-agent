# 物象 · 商品图 Agent

Node.js 22+，无需安装依赖。运行 `npm run dev`，打开 http://127.0.0.1:3000 。

服务端读取 `.env.local` 中的 DIFY_API_KEY。该文件已加入忽略规则。前端仅访问 /api/generate。Vercel 需添加同名环境变量，当前未部署或设置云端变量。

验收时上传照片，检查预览及压缩大小。选择比例、场景、数量，输入要求后生成。对话显示真实节点进度，成功后显示图片墙和下载入口。图片跨域限制下载时会打开原图供保存。浏览器不能解码的 HEIC 需转换 JPG、PNG 或 WebP。

真实调用使用桌面商品照，1:1、两种都要、2 张。上传成功，在「看图识商品」节点失败。模型 gemini-2.5-flash-preview-05-20-nothink 已退役，供应商返回 model_retired。需替换该模型并重新发布 Dify 应用。

本目录没有原页面源码，此交付为新建的独立页面。Vercel 连接账户未发现可对应项目。

官方接口依据 https://docs.dify.ai/en/api-reference/guides/chatflow ，使用 /files/upload 和 /chat-messages streaming，并按应用参数传入 product_image、ratio、scene、count。
