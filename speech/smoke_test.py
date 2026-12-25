"""Smoke test: imports, audio decoding and API health.

    python -m speech.smoke_test                         # in-process, offline
    python -m speech.smoke_test --url http://127.0.0.1:8765   # against a running service

Uses a synthetic tone only to prove the software path works. It is not evidence about recitation.
"""
import argparse
import sys
from io import BytesIO

import numpy as np
import soundfile as sf


def tone_wav():
    buffer = BytesIO()
    sf.write(buffer, .4*np.sin(.15*np.arange(16000)), 16000, format='WAV')
    return buffer.getvalue()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', help='Base URL of a running service')
    args = parser.parse_args()

    from speech.audio import load
    signal, quality = load(BytesIO(tone_wav()), ('WAV',))
    assert len(signal) and np.isfinite(signal).all(), 'decoding failed'
    print('decode    ok', quality['trimmed_duration_ms'], 'ms')

    if args.url:
        import httpx
        client = httpx.Client(base_url=args.url, timeout=30)
    else:
        from fastapi.testclient import TestClient
        from speech.service import app
        client = TestClient(app)
    health = client.get('/health')
    assert health.status_code == 200, health.text
    body = health.json()
    print('health   ', body['status'], body['model_version'], 'issues:', body['issues'] or 'none')
    ids = client.get('/coverage').json()['ayah_ids']
    print('coverage ', len(ids), 'ayat:', ids[0], '...', ids[-1])
    bad = client.post('/check', data={'ayah': '001001'}, files={'audio': b'not audio'})
    assert bad.status_code == 415, bad.text
    print('reject    ok (415 for non-audio)')
    bad = client.post('/scan', data={'mode': 'check'}, files={'audio': b'not audio'})
    assert bad.status_code == 415, bad.text
    print('scan      ok (415 for non-audio)')
    return 0


if __name__ == '__main__':
    sys.exit(main())
