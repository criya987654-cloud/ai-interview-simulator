import os, json, re, time
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

MODELS = [m.strip() for m in
          os.getenv("GEMINI_MODEL", "gemini-3.8-flash").split(",") if m.strip()]


def call_llm(system_prompt, user_prompt, temperature=0.7, rounds=2, timeout_ms=10000):
    """Provider switch karna ho toh sirf yeh function badlo."""
    last_error = None
    for rnd in range(rounds):
        for model in MODELS:
            try:
                response = client.models.generate_content(
                    model=model,
                    contents=user_prompt,
                    config=types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        temperature=temperature,
                        response_mime_type="application/json",
                        http_options=types.HttpOptions(timeout=timeout_ms),
                    ),
                )
                text = response.text.strip()
                text = re.sub(r"^```(?:json)?|```$", "", text).strip()
                return json.loads(text)
            except Exception as e:
                last_error = e
                msg = str(e)
                bad_json = isinstance(e, json.JSONDecodeError)
                if bad_json or any(k in msg for k in ("503", "504", "429", "UNAVAILABLE",
                                                      "DEADLINE", "404", "NOT_FOUND")):
                    print(f"{model} failed ({msg[:60]}), trying next model...")
                    continue
                raise
        time.sleep(2)
    raise last_error