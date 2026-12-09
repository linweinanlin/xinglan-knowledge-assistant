"""HTTP-only client. Model/database secrets belong exclusively to the Node server."""
import html
import os
import requests


class ClientError(Exception):
    pass


class KnowledgeClient:
    def __init__(self, base_url=None):
        self.base_url = (base_url or os.getenv('KNOWLEDGE_API_URL', 'http://127.0.0.1:3100')).rstrip('/')
        self.session = requests.Session()
        self.session.trust_env = False  # Local requests must not go through a system proxy.

    def _request(self, path, payload=None):
        try:
            response = self.session.request('GET' if payload is None else 'POST', self.base_url + '/api/knowledge/' + path,
                                            json=payload, timeout=(5, 150))
            data = response.json()
        except requests.Timeout as exc:
            raise ClientError('请求超时，请稍后重试；本轮未写入对话。') from exc
        except (requests.RequestException, ValueError) as exc:
            raise ClientError('无法连接知识库服务，请检查启动窗口和后端地址。') from exc
        if not response.ok:
            raise ClientError(data.get('error', '知识库服务暂时不可用。'))
        return data

    def ask(self, question, history):
        return self._request('ask', {'question': question, 'history': history[-20:]})

    def ingest(self):
        return self._request('ingest', {})

    def status(self):
        return self._request('status')


def submit_question(question, history, client):
    if not question or not question.strip():
        raise ClientError('请先输入问题。')
    if len(question) > 2000:
        raise ClientError('问题请控制在 2000 字以内。')
    result = client.ask(question.strip(), history)
    if not isinstance(result, dict) or not isinstance(result.get('answer'), str) or not result.get('id'):
        raise ClientError('后端返回了无法识别的回答，请重试。')
    updated = history + [{'role': 'user', 'content': question.strip()}, {'role': 'assistant', 'content': result['answer'][:6000]}]
    return result, updated


def render_sources(result):
    escape = lambda value: html.escape(str(value), quote=True)
    sources = result.get('sources', [])
    if not sources:
        return '<p class="empty-source">本轮没有可展示的有效引用，请补充资料或查看回答提示。</p>'
    cards = []
    for i, source in enumerate(sources, 1):
        quotes = [citation['quote'] for claim in result.get('claims', []) for citation in claim.get('citations', [])
                  if citation.get('sourceId') == source['id']]
        quoted = ''.join(f'<blockquote>{escape(quote)}</blockquote>' for quote in dict.fromkeys(quotes))
        cards.append(f'<details class="source-card"><summary>[{i}] {escape(source["title"])} · {escape(source["section"])}</summary>'
                     f'{quoted}<p>{escape(source["text"])}</p><small>片段编号：{escape(source["documentId"])}</small></details>')
    return ''.join(cards)
