
function startInterview() {
    alert("Welcome to AI Interview Simulator!");
}

// AI Interviewer Voice

function speakQuestion() {
    const question = document.getElementById("question");

    if (!question) return;

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(
        question.innerText
    );

    speech.lang = "en-US";
    speech.rate = 0.9;
    speech.pitch = 1;

    window.speechSynthesis.speak(speech);
}

// Stop AI Voice

function stopSpeaking() {
    window.speechSynthesis.cancel();
}

// Microphone functionality

let recognition;
let isListening = false;

// Set initial button text
window.addEventListener("DOMContentLoaded", function () {
    const micButton = document.getElementById("micButton");

    if (micButton) {
        micButton.innerText = "🎤 Start Microphone";
    }
});

function toggleMic() {

    const micButton = document.getElementById("micButton");
    const answer = document.getElementById("answer");
    const voiceStatus = document.getElementById("voiceStatus");

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        voiceStatus.innerText =
            "Speech recognition is not supported in this browser.";
        return;
    }

    if (isListening) {
        recognition.stop();
        return;
    }

    recognition = new SpeechRecognition();

    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = function () {
        isListening = true;
        micButton.innerText = "🎤 Stop Microphone";
        voiceStatus.innerText = "Listening...";
    };

    recognition.onresult = function (event) {
        let transcript = "";

        for (let i = 0; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript + " ";
        }

        answer.value = transcript;
    };

    recognition.onend = function () {
        isListening = false;
        micButton.innerText = "🎤 Start Microphone";
        voiceStatus.innerText = "Microphone stopped.";
    };

    recognition.onerror = function () {
        isListening = false;
        micButton.innerText = "🎤 Start Microphone";
        voiceStatus.innerText = "Microphone error. Please try again.";
    };

    recognition.start();
}






// Show chosen setup on interview page
window.addEventListener("DOMContentLoaded", function () {
    const question = document.getElementById("question");
    if (!question) return;

    const domain = localStorage.getItem("interviewDomain");
    const type = localStorage.getItem("interviewType");
    const difficulty = localStorage.getItem("interviewDifficulty");

    if (domain && type && difficulty) {
        question.innerText =
            "Hello! Welcome to your " + difficulty + " " + type +
            " interview on " + domain +
                   ". I am your AI interviewer. Let's begin with a short introduction.";
    }
});
// ===== AI Interview Flow =====
const TOTAL_QUESTIONS = 5;
let questionNumber = 0;
let currentQuestion = "";
let askedQuestions = [];
let results = [];

function getSetup() {
    return {
        type: localStorage.getItem("interviewType") || "Technical",
        domain: localStorage.getItem("interviewDomain") || "Python",
        difficulty: localStorage.getItem("interviewDifficulty") || "Beginner"
    };
}

async function loadQuestion() {
    const qEl = document.getElementById("question");
    if (!qEl) return;

    questionNumber++;
    document.getElementById("progress").innerText =
        "Question " + questionNumber + " of " + TOTAL_QUESTIONS;
    qEl.innerText = "Generating question...";
    document.getElementById("answer").value = "";
    document.getElementById("feedback").style.display = "none";
    document.getElementById("nextButton").style.display = "none";

    // Question 1: fixed intro question 
    if (questionNumber === 1) {
        currentQuestion = "Tell me about yourself. Please introduce yourself, " +
            "your background, and what interests you about " + getSetup().domain + ".";
        askedQuestions.push(currentQuestion);
        qEl.innerText = currentQuestion;
        speakQuestion();
        return;
    }
    try {
        const res = await fetch("/api/question", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                ...getSetup(),
                previous: askedQuestions,
                number: questionNumber
            })
        });
        if (res.status === 401) { window.location.href = "/login"; return; }
        const data = await res.json();
        if (data.error) throw new Error(data.error);

        currentQuestion = data.question;
        askedQuestions.push(currentQuestion);
        qEl.innerText = currentQuestion;
        speakQuestion();
    } catch (e) {
        questionNumber--;
        qEl.innerText = "Could not load question. Refresh the page and try again.";
    }
}

function addList(parent, title, items) {
    const h = document.createElement("h4");
    h.innerText = title;
    h.style.cssText = "color:#60a5fa; margin-top:12px;";
    parent.appendChild(h);
    const ul = document.createElement("ul");
    ul.style.cssText = "padding-left:20px; color:#cbd5e1; line-height:1.6;";
    (items || []).forEach(t => {
        const li = document.createElement("li");
        li.innerText = t;
        ul.appendChild(li);
    });
    parent.appendChild(ul);
}

async function submitAnswer() {
    const answer = document.getElementById("answer").value.trim();
    if (answer === "") {
        alert("Please enter your answer first!");
        return;
    }
    if (isListening && recognition) recognition.stop();

    const fb = document.getElementById("feedback");
    fb.style.display = "block";
    fb.innerText = "Evaluating your answer...";

    try {
        const res = await fetch("/api/evaluate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                ...getSetup(),
                question: currentQuestion,
                answer: answer
            })
        });
        const r = await res.json();
        if (r.error) throw new Error(r.error);

        results.push({ question: currentQuestion, answer: answer, score: r.score });

        fb.innerHTML = "";
        const score = document.createElement("h3");
        score.innerText = "Score: " + r.score + " / 10";
        score.style.color = "#86efac";
        fb.appendChild(score);
        addList(fb, "Strengths", r.strengths);
        addList(fb, "Weaknesses", r.weaknesses);
        addList(fb, "How to improve", r.improvement_tips);
        addList(fb, "Ideal answer", [r.ideal_answer]);

        const next = document.getElementById("nextButton");
        next.innerText = questionNumber >= TOTAL_QUESTIONS
            ? "Finish Interview" : "Next Question →";
        next.style.display = "block";
    } catch (e) {
        fb.innerText = "Evaluation failed. Please try submitting again.";
    }
}

function nextQuestion() {
    if (questionNumber >= TOTAL_QUESTIONS) {
        showSummary();
    } else {
        loadQuestion();
    }
}

function showSummary() {
    const total = results.reduce((s, r) => s + r.score, 0);
    const room = document.querySelector(".interview-room");
    room.innerHTML = "<h1>Interview Complete 🎉</h1>" +
        "<div class='question-card'><h2>Total Score: " + total + " / " +
        (TOTAL_QUESTIONS * 10) + "</h2></div>";
    results.forEach((r, i) => {
        const card = document.createElement("div");
        card.className = "question-card";
        const h = document.createElement("h3");
        h.innerText = "Q" + (i + 1) + ": " + r.score + "/10";
        const p = document.createElement("p");
        p.innerText = r.question;
        card.appendChild(h);
        card.appendChild(p);
        room.appendChild(card);
    });
    const btn = document.createElement("button");
    btn.innerText = "Start New Interview";
    btn.onclick = () => window.location.href = "/setup";
    room.appendChild(btn);
}

// ===== Welcome greeting, phir questions automatically =====
let flowStarted = false;

function speakText(text, onDone) {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.9;
    u.pitch = 1;
    u.onend = function () { onDone("ok"); };
    u.onerror = function (e) {
        onDone(e.error === "not-allowed" ? "blocked" : "ok");
    };
    window.speechSynthesis.speak(u);
}

function beginInterview() {
    if (flowStarted) return;
    flowStarted = true;

    const s = getSetup();
    const qEl = document.getElementById("question");
    document.getElementById("progress").innerText = "Welcome";

    const greeting =
        "Hello! Welcome to your " + s.difficulty + " " + s.type +
        " interview on " + s.domain +
        ". I am your AI interviewer. Let's begin with the first question.";

    qEl.innerText = greeting;

    speakText(greeting, function (status) {
        if (status === "blocked") {
            // Browser ne auto-voice roka, ek click pe shuru karo
            flowStarted = false;
            qEl.innerText = greeting + "\n\n(Click anywhere on the page to begin)";
            document.addEventListener("click", beginInterview, { once: true });
        } else {
            loadQuestion();
        }
    });
}

window.addEventListener("load", function () {
    if (document.getElementById("question")) {
        setTimeout(beginInterview, 800);
    }
});