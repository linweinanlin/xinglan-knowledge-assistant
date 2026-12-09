import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from client import KnowledgeClient, ClientError, render_sources, submit_question


class Handler(BaseHTTPRequestHandler):
    payloads = []
    def log_message(self, *_):
        pass
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get('Content-Length', '0'))) or b'{}')
        self.payloads.append((self.path, body))
        data = {'ok': True, 'documents': 6} if self.path.endswith('/ingest') else {
            'id': 'answer-1', 'status': 'answered', 'answer': '主机保修 12 个月。[1]',
            'standaloneQuestion': body.get('question', ''), 'elapsedMs': 17,
            'claims': [], 'sources': [{'id':'S1','documentId':'a','title':'<script>alert(1)</script>','section':'保修','text':'主机保修 12 个月。'}]}
        self.send_response(503 if body.get('question') == 'error' else 200)
        self.send_header('Content-Type', 'application/json'); self.end_headers()
        self.wfile.write(json.dumps({'error':'请先配置模型'} if body.get('question') == 'error' else data).encode())


class ClientTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = HTTPServer(('127.0.0.1', 0), Handler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True); cls.thread.start()
        cls.client = KnowledgeClient(f'http://127.0.0.1:{cls.server.server_port}')
    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown(); cls.server.server_close(); cls.thread.join()
    def test_sends_history_and_loads_samples_over_http(self):
        history = [{'role':'user','content':'主机保修多久？'}]
        self.client.ask('配件呢？', history)
        self.assertEqual(Handler.payloads[-1], ('/api/knowledge/ask', {'question':'配件呢？','history':history}))
        self.assertEqual(self.client.ingest()['documents'], 6)
    def test_configuration_error_is_visible(self):
        with self.assertRaisesRegex(ClientError, '请先配置模型'):
            self.client.ask('error', [])
    def test_sources_escape_untrusted_document_content(self):
        result = self.client.ask('保修？', [])
        rendered = render_sources(result)
        self.assertNotIn('<script>', rendered)
        self.assertIn('&lt;script&gt;', rendered)
        self.assertIn('主机保修 12 个月', rendered)
    def test_failed_turn_preserves_previous_history(self):
        old = [{'role':'user','content':'前一轮'}]
        with self.assertRaises(ClientError):
            submit_question('error', old, self.client)
        self.assertEqual(old, [{'role':'user','content':'前一轮'}])
    def test_successful_turn_does_not_mutate_previous_history(self):
        old = []
        result, history = submit_question('保修？', old, self.client)
        self.assertEqual(old, [])
        self.assertEqual(len(history), 2)
        self.assertEqual(history[-1]['content'], result['answer'])


if __name__ == '__main__':
    unittest.main()
