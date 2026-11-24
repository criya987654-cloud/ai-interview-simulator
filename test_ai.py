from ai_service import call_llm

result = call_llm("Return only JSON like this: {\"ok\": true}", "test")
print(result)