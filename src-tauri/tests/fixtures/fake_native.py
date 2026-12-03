#!/usr/bin/env python3
import json, os, pathlib, sys, time
root = pathlib.Path('FIXTURE_ROOT')
agent = 'AGENT_NAME'
line = sys.stdin.readline()
with (root / 'prompts').open('a') as log:
    log.write(line.strip() + '\n')
def emit(value):
    print(json.dumps(value), flush=True)
if (root / 'fail').exists():
    emit({'type': 'result', 'is_error': True, 'result': 'network disconnected'})
    sys.exit(1)
if (root / 'timeline').exists():
    before, after = 'Checking the document.', 'The document is ready.'
    tool_id = 'read-document'
    if agent == 'claude':
        def claude_text(text):
            emit({'type': 'stream_event', 'event': {'type': 'content_block_start', 'index': 0, 'content_block': {'type': 'text', 'text': ''}}})
            emit({'type': 'stream_event', 'event': {'type': 'content_block_delta', 'index': 0, 'delta': {'type': 'text_delta', 'text': text}}})
            emit({'type': 'stream_event', 'event': {'type': 'content_block_stop', 'index': 0}})
        emit({'type': 'system', 'subtype': 'init'})
        claude_text(before)
        emit({'type': 'assistant', 'message': {'content': [{'type': 'text', 'text': before}, {'type': 'tool_use', 'id': tool_id, 'name': 'Read', 'input': {'file_path': 'document.md'}}]}})
        emit({'type': 'user', 'message': {'content': [{'type': 'tool_result', 'tool_use_id': tool_id, 'content': 'found'}]}})
        claude_text(after)
        emit({'type': 'assistant', 'message': {'content': [{'type': 'text', 'text': after}]}})
        emit({'type': 'result', 'result': after})
    else:
        def pi_text(text, reason):
            emit({'type': 'message_update', 'assistantMessageEvent': {'type': 'text_delta', 'delta': text}})
            emit({'type': 'message_end', 'message': {'role': 'assistant', 'stopReason': reason, 'content': [{'type': 'text', 'text': text}]}})
        emit({'type': 'agent_start'})
        pi_text(before, 'toolUse')
        emit({'type': 'tool_execution_start', 'toolCallId': tool_id, 'toolName': 'read', 'args': {'path': 'document.md'}})
        emit({'type': 'tool_execution_end', 'toolCallId': tool_id, 'toolName': 'read', 'isError': False})
        pi_text(after, 'stop')
        emit({'type': 'agent_end', 'willRetry': False})
        emit({'type': 'agent_settled'})
    sys.exit(0)
if agent == 'claude':
    emit({'type': 'system', 'subtype': 'init'})
    emit({'type': 'stream_event', 'event': {'type': 'content_block_delta', 'delta': {'type': 'text_delta', 'text': 'working'}}})
else:
    emit({'type': 'agent_start'})
    emit({'type': 'message_update', 'assistantMessageEvent': {'type': 'text_delta', 'delta': 'working'}})
    emit({'type': 'turn_end', 'message': {'role': 'assistant', 'stopReason': 'toolUse'}})
    emit({'type': 'message_end', 'message': {'role': 'assistant', 'stopReason': 'error', 'errorMessage': 'temporary error'}})
    emit({'type': 'agent_end', 'willRetry': True})
(root / 'pid').write_text(str(os.getpid()))
while not (root / 'finish').exists():
    time.sleep(.02)
pathlib.Path('background.md').write_text('finished while the UI was disconnected')
if agent == 'claude':
    emit({'type': 'result', 'result': 'finished document'})
else:
    emit({'type': 'message_end', 'message': {'role': 'assistant', 'content': [{'type': 'text', 'text': 'finished document'}]}})
    emit({'type': 'agent_end', 'willRetry': False})
    emit({'type': 'agent_settled'})
    # RPC stays alive until its owner ends the completed execution.
    time.sleep(30)
