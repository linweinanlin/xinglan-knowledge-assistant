# 本地启动

推荐 Node.js 24、Python 3.12、Windows PowerShell。Node 最低 22。
本项目基于 langchain-ai/langchain-nextjs-template，上游示例继续保留。

## 最快启动

1. 双击项目根目录 `start-demo.cmd`。首次自动安装依赖并创建 `.env.local`。
2. 在本机编辑 `.env.local`，填写 `LLM_API_KEY`，不要把密钥发到仓库、截图或文档里。
3. 默认配置为：

```dotenv
LLM_API_KEY="在本机填写"
LLM_BASE_URL="https://api.deepseek.com"
LLM_MODEL="deepseek-flash"
KNOWLEDGE_STORAGE="local"
EMBEDDING_BACKEND="local"
```

DeepSeek/自定义服务必须显式填写 `LLM_API_KEY`；旧的 `OPENAI_API_KEY` 只会在目标为 OpenAI 官方 HTTPS 地址时用于回退，不会自动发给其他供应商。

4. 重新启动，打开 `http://127.0.0.1:7860`，点击“载入样例资料”，再提问。
5. 保持启动窗口打开；回到窗口按 Enter 停止它启动的两个服务。

默认无须 Supabase，无须 GPU，无须额外 Embedding API。
本地使用量化的 `Xenova/bge-small-zh-v1.5` 中文嵌入模型，CPU 推理，512 维，CLS 池化后归一化。
首次需从 Hugging Face 下载模型，之后缓存于 `work/models/`。
本地向量文件是 `work/knowledge-store.json`。样例重复导入覆盖同一快照，不增加副本。
更换嵌入模型或服务后必须重新导入，不能混用不同向量空间。

原始 Next.js 示例还可以访问 `http://127.0.0.1:3100/retrieval`。
它们使用上游的 OpenAI/Supabase 配置；新的 DeepSeek/本地配置不会自动替换所有上游示例。

## 手动启动与检查

```powershell
node .yarn/releases/yarn-3.5.1.cjs install --immutable
uv venv --python 3.12 .venv
uv pip install --python .venv/Scripts/python.exe -r gradio_app/requirements.txt

# 终端 1
$env:NODE_USE_ENV_PROXY='1'
$env:NO_PROXY='localhost,127.0.0.1,::1'
node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3100

# 终端 2
$env:NO_PROXY='localhost,127.0.0.1,::1'
.venv/Scripts/python.exe gradio_app/app.py

# 检查
node .yarn/releases/yarn-3.5.1.cjs test
node .yarn/releases/yarn-3.5.1.cjs typecheck
node .yarn/releases/yarn-3.5.1.cjs lint
node .yarn/releases/yarn-3.5.1.cjs build
.venv/Scripts/python.exe -m unittest discover -s gradio_app -p 'test_*.py'
node scripts/evaluate.mjs
```

没有 uv 时，先安装 Python 3.12，再用 `py -3.12 -m venv .venv` 和
`.venv/Scripts/python.exe -m pip install -r gradio_app/requirements.txt`。

## 可选：Supabase / 云嵌入

只有准备采用云向量数据库时才需要这一节。
在自己的 Supabase 项目 SQL 编辑器运行 `supabase/knowledge.sql`，再配置：

```dotenv
KNOWLEDGE_STORAGE="supabase"
EMBEDDING_BACKEND="api"
EMBEDDING_API_KEY="单独的嵌入服务密钥"
EMBEDDING_BASE_URL="https://api.openai.com/v1"
EMBEDDING_MODEL="text-embedding-3-small"
SUPABASE_URL="自己的项目地址"
SUPABASE_PRIVATE_KEY="仅供后端使用的 service_role/secret key"
```

此路径要求服务支持 `dimensions=1536`，与默认本地模型的 512 维不同。
SQL 使用单独的 `knowledge_documents` 表、启用 RLS，不删除或改动上游 `documents`。
Supabase 路径已提供代码、SQL 与错误处理，本次没有实际云项目，未验证真实云端读写。

## 常见问题

- **缺少密钥：** 编辑 `.env.local` 后重启后端。页面不会要求输入密钥。
- **模型下载失败：** 检查访问 Hugging Face 的网络；启动脚本支持电脑已有 HTTP_PROXY/HTTPS_PROXY，且让本机请求绕过代理。
- **502 或超时：** 检查 DeepSeek 密钥、余额、网络及模型名称。接口不会把供应商内部错误或密钥显示给前端。
- **端口占用：** 先关闭之前的启动窗口，或运行 `scripts/start-demo.ps1 -ApiPort 3110 -UiPort 7861`。
- **仍在准备：** 首次模型下载、Next.js 编译会慢一些；面试前提前启动并载入资料。
- **想增加资料：** 修改 `data/sample-documents.json` 的标题、章节、内容和唯一 documentId，再重新载入。当前只导入这些短章节，不支持任意文件上传。

仅供本机使用，默认绑定 127.0.0.1，Gradio 不创建公开分享链接。
公开部署前需要另做登录、资料权限隔离、请求限流和可观测性。
