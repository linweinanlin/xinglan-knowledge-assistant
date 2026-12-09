"""Run with .venv/Scripts/python gradio_app/app.py (Python 3.11/3.12)."""
import os
import gradio as gr
from client import KnowledgeClient, ClientError, submit_question, render_sources

client = KnowledgeClient()
CSS = """
.gradio-container {max-width:1120px!important; margin:auto!important;}
.source-card {padding:14px 16px; margin:10px 0; border:1px solid #dbe3ea; border-radius:10px; background:#fff; color:#243342;}
.source-card summary {cursor:pointer;font-weight:600;}
.source-card p {white-space:pre-wrap;line-height:1.8;}
.source-card blockquote {border-left:3px solid #2b806c;margin:14px 0;padding:8px 14px;background:#eef7f3;}
.source-card small,.empty-source {color:#687786;}
"""


def check_status():
    try:
        status = client.status()
        if not status['configured']:
            return '待配置：' + '、'.join(status['missing']) + '。请在项目 .env.local 中填写后重启后端。'
        return f'服务已连接 · {status["model"]} · {"本地向量库" if status["storage"] == "local" else "Supabase"}；首次使用请载入样例资料。'
    except ClientError as exc:
        return str(exc)


def load_samples():
    try:
        result = client.ingest()
        return f'已载入 {result["documents"]} 份虚构样例资料，可以开始提问。重复载入不会增加副本。'
    except ClientError as exc:
        return str(exc)


def respond(question, history, archive, progress=gr.Progress()):
    progress(0.1, desc='正在检索并核验引用…')
    try:
        result, updated = submit_question(question, history, client)
    except ClientError as exc:
        return history, history, archive, gr.skip(), gr.skip(), str(exc), question
    archive = archive + [{'question': question, 'result': result}]
    choices = [(f'第 {i + 1} 轮 · {entry["question"][:24]}', entry['result']['id']) for i, entry in enumerate(archive)]
    labels = {'answered': '已核验来源编号与原文', 'insufficient_evidence': '资料不足', 'verification_failed': '引用校验未通过'}
    status = f'{labels.get(result["status"], result["status"])} · {result["elapsedMs"] / 1000:.2f} 秒'
    progress(1)
    return updated, updated, archive, gr.Dropdown(choices=choices, value=result['id']), render_sources(result), status, ''


def select_sources(answer_id, archive):
    for entry in archive:
        if entry['result']['id'] == answer_id:
            return render_sources(entry['result'])
    return '<p class="empty-source">提问后，在这里查看回答对应的原文。</p>'


def clear_chat():
    return [], [], [], gr.Dropdown(choices=[], value=None), '<p class="empty-source">对话已清空，样例资料仍保留。</p>', '已开始新对话。', ''


def build_app():
    with gr.Blocks(title='星澜产品知识库', analytics_enabled=False) as app:
        gr.Markdown('# 星澜产品知识库\n连续追问，查看依据。回答仅基于已载入的产品资料。')
        history = gr.State([])
        archive = gr.State([])
        with gr.Row():
            with gr.Column(scale=1, min_width=250):
                gr.Markdown('### 资料\n6 份产品说明与售后流程，均为**虚构样例**，不代表真实商家承诺。')
                load = gr.Button('载入样例资料', variant='primary')
                refresh = gr.Button('检查服务连接')
                clear = gr.Button('清空对话')
                gr.Markdown('### 可以这样问\n先问主机，再追问配件；也可以试试资料中没有说明的问题。')
            with gr.Column(scale=3):
                chat = gr.Chatbot(label='对话', height=340, render_markdown=False, buttons=['copy'], allow_tags=False, elem_id='knowledge-chat')
                question = gr.Textbox(label='你的问题', placeholder='例如：星澜 A 主机保修多久？', lines=2, max_lines=4, elem_id='question-input')
                gr.Examples(examples=[['星澜 A 主机保修多久？'], ['那充电线呢？'], ['星澜 B 可以不插电使用吗？'], ['支持免费上门维修吗？']], inputs=question, label='示例问题')
                send = gr.Button('发送', variant='primary')
                status = gr.Textbox(label='服务状态', value='点击“检查服务连接”确认配置。', interactive=False, lines=2, elem_id='service-status')
        gr.Markdown('### 引用来源\n选择任意一轮回答，展开查看原文。引用校验不等于事实正确性保证。')
        selector = gr.Dropdown(label='查看哪一轮的依据', choices=[], interactive=True)
        evidence = gr.HTML('<p class="empty-source">提问后，在这里查看回答对应的原文。</p>', elem_id='source-evidence')
        args = dict(fn=respond, inputs=[question, history, archive], outputs=[chat, history, archive, selector, evidence, status, question], concurrency_id='conversation', concurrency_limit=1)
        send.click(**args)
        question.submit(**args)
        load.click(load_samples, outputs=status, concurrency_id='conversation')
        refresh.click(check_status, outputs=status)
        clear.click(clear_chat, outputs=[chat, history, archive, selector, evidence, status, question], concurrency_id='conversation')
        chat.clear(clear_chat, outputs=[chat, history, archive, selector, evidence, status, question], concurrency_id='conversation')
        selector.change(select_sources, inputs=[selector, archive], outputs=evidence)
        app.load(check_status, outputs=status)
    return app


if __name__ == '__main__':
    build_app().queue(max_size=10).launch(server_name='127.0.0.1', server_port=int(os.getenv('GRADIO_SERVER_PORT', '7860')),
                                        share=False, inbrowser=False, theme=gr.themes.Soft(primary_hue='teal'), css=CSS, footer_links=[])
