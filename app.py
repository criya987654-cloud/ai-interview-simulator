import os
from flask import Flask, render_template, request, redirect, url_for, session, jsonify
from dotenv import load_dotenv
from prompts import (QUESTION_SYSTEM, build_question_prompt,
                     EVALUATOR_SYSTEM, build_eval_prompt)
from ai_service import call_llm

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv("SECRET_KEY", "dev-key")

TOTAL_QUESTIONS = 5

# Temporary users (baad mein database laga sakte ho)
users = {}


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        username = request.form.get("username")
        password = request.form.get("password")

        if username in users and users[username] == password:
            session["user"] = username
            return redirect(url_for("setup"))
        return render_template("login.html", error="Invalid username or password")

    return render_template("login.html")


@app.route("/signup", methods=["GET", "POST"])
def signup():
    if request.method == "POST":
        username = request.form.get("username")
        password = request.form.get("password")

        if username in users:
            return render_template("signup.html", error="Username already exists")

        users[username] = password
        return redirect(url_for("login"))

    return render_template("signup.html")


@app.route("/logout")
def logout():
    session.pop("user", None)
    return redirect(url_for("home"))


@app.route("/setup")
def setup():
    if "user" not in session:
        return redirect(url_for("login"))
    return render_template("setup.html")


@app.route("/interview")
def interview():
    if "user" not in session:
        return redirect(url_for("login"))
    return render_template("interview.html")


@app.route("/api/question", methods=["POST"])
def api_question():
    if "user" not in session:
        return jsonify({"error": "Not logged in"}), 401
    d = request.get_json()
    try:
        result = call_llm(
            QUESTION_SYSTEM,
            build_question_prompt(d["type"], d["domain"], d["difficulty"],
                                  d.get("previous", []), d["number"], TOTAL_QUESTIONS),
            temperature=0.9,
        )
        return jsonify({"question": result["question"]})
    except Exception as e:
        print("Question error:", e)
        return jsonify({"error": "Could not generate question"}), 500


@app.route("/api/evaluate", methods=["POST"])
def api_evaluate():
    if "user" not in session:
        return jsonify({"error": "Not logged in"}), 401
    d = request.get_json()
    try:
        result = call_llm(
            EVALUATOR_SYSTEM,
            build_eval_prompt(d["type"], d["domain"], d["difficulty"],
                              d["question"], d["answer"]),
            temperature=0.2,
            timeout_ms=15000,
            rounds=2,
        )
        return jsonify(result)
    except Exception as e:
      print("Evaluate error:", repr(e))
    return jsonify({"error": str(e)}), 500

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=True) 