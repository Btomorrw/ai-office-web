/* AI 비서실 대시보드 — Google 로그인 게이트 + 지시 입력 + 4인 채팅방 + 26초 폴링 */
(function () {
  "use strict";

  var CFG = window.APP_CONFIG || {};
  var SESSION_KEY = "aiOfficeSession";
  var POLL_MS = Number(CFG.POLL_INTERVAL_MS) || 26000;

  var PEOPLE = {
    web: { name: "정희설", emoji: "🙋", side: "right", cls: "me" },
    pickle: { name: "피클 AI", emoji: "🥒", side: "left", cls: "pickle" },
    muse: { name: "메타 뮤즈", emoji: "🎨", side: "left", cls: "muse" },
    instinct: { name: "인스팅트", emoji: "⚡", side: "left", cls: "instinct" },
    gemini: { name: "제미나이", emoji: "💎", side: "left", cls: "gemini" }
  };
  var ORDER = ["muse", "instinct", "pickle", "gemini"];

  var els = {};
  var state = { messages: [], turns: 1, polling: null, lastPoll: 0 };

  function $(id) {
    return document.getElementById(id);
  }

  function person(source) {
    return PEOPLE[source] || { name: source || "알 수 없음", emoji: "❓", side: "left", cls: "muse" };
  }

  function nextSpeaker(source) {
    var index = ORDER.indexOf(source);
    if (index === -1) return ORDER[0];
    return ORDER[(index + 1) % ORDER.length];
  }

  function baseUrl() {
    return String(CFG.RELAY_BASE_URL || "").replace(/\/+$/, "");
  }

  function configReady() {
    var clientId = String(CFG.GOOGLE_CLIENT_ID || "");
    var base = baseUrl();
    return clientId && clientId.indexOf("YOUR_") !== 0 && base && base.indexOf("YOUR-RELAY") === -1;
  }

  // ---------------------------------------------------------------- session
  function getSession() {
    try {
      var raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.token) return null;
      if (parsed.expiresAt && parsed.expiresAt * 1000 <= Date.now()) {
        sessionStorage.removeItem(SESSION_KEY);
        return null;
      }
      return parsed;
    } catch (err) {
      return null;
    }
  }

  function saveSession(data) {
    var session = { token: data.token, email: data.email, expiresAt: data.expires_at };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  function showLogin(message) {
    clearSession();
    if (state.polling) {
      clearInterval(state.polling);
      state.polling = null;
    }
    els.app.hidden = true;
    els.gate.hidden = false;
    if (message) showError(message);
    if (window.google && google.accounts && google.accounts.id) {
      try {
        google.accounts.id.disableAutoSelect();
      } catch (err) {
        /* noop */
      }
    }
  }

  function showApp(session) {
    els.gate.hidden = true;
    els.app.hidden = false;
    els.userEmail.textContent = session.email || "";
    hideError();
    startPolling();
    loadFeed();
    checkGemini();
  }

  function showError(message) {
    els.loginError.textContent = message;
    els.loginError.hidden = false;
  }

  function hideError() {
    els.loginError.hidden = true;
  }

  // ------------------------------------------------------- gemini 준비 상태
  // 릴레이 루트(/)는 공개 메타 정보라 세션 없이 읽어 제미나이 키 유무만 확인한다.
  // 키가 없으면 서버가 target=gemini 를 409로 거절하므로, 그 전에 선택지를 잠근다.
  function checkGemini() {
    if (!configReady()) return;
    fetch(baseUrl() + "/")
      .then(function (res) {
        return res.json();
      })
      .then(function (meta) {
        if (!meta || meta.gemini_enabled !== false) return;
        var option = $("target-gemini");
        var card = $("card-gemini");
        if (option) {
          option.disabled = true;
          option.textContent = "💎 제미나이 (키 미설정)";
          if (els.target.value === "gemini") els.target.value = "auto";
        }
        if (card) {
          card.classList.add("off");
          card.setAttribute("title", "서버에 GEMINI_API_KEY 가 없어 3인으로 동작 중입니다.");
        }
      })
      .catch(function () {
        /* 메타 조회 실패는 무시 — 서버가 409로 알려 준다 */
      });
  }

  // ------------------------------------------------------------------- api
  function api(path, options) {
    options = options || {};
    if (!configReady()) {
      return Promise.reject(new Error("config.js의 GOOGLE_CLIENT_ID와 RELAY_BASE_URL을 먼저 채워 주세요."));
    }
    var headers = { "Content-Type": "application/json" };
    if (options.auth !== false) {
      var session = getSession();
      if (!session) {
        showLogin("로그인이 필요합니다.");
        return Promise.reject(new Error("로그인이 필요합니다."));
      }
      headers.Authorization = "Bearer " + session.token;
    }
    return fetch(baseUrl() + path, {
      method: options.method || "GET",
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined
    }).then(function (res) {
      if (res.status === 401) {
        showLogin("세션이 만료되었습니다. 다시 로그인하세요.");
        throw new Error("세션이 만료되었습니다.");
      }
      return res
        .json()
        .catch(function () {
          return {};
        })
        .then(function (data) {
          if (!res.ok) throw new Error(data.detail || "HTTP " + res.status);
          return data;
        });
    });
  }

  // ---------------------------------------------------------------- google
  function initGoogle() {
    if (!window.google || !google.accounts || !google.accounts.id) {
      window.setTimeout(initGoogle, 300);
      return;
    }
    if (!configReady()) {
      showError("config.js에 GOOGLE_CLIENT_ID와 RELAY_BASE_URL을 채워 주세요.");
      return;
    }
    google.accounts.id.initialize({
      client_id: CFG.GOOGLE_CLIENT_ID,
      callback: onCredential,
      auto_select: false,
      cancel_on_tap_outside: true
    });
    google.accounts.id.renderButton(els.gButton, {
      theme: "outline",
      size: "large",
      shape: "pill",
      text: "signin_with",
      locale: "ko",
      width: 288
    });
  }

  function onCredential(response) {
    hideError();
    api("/api/auth/google", {
      method: "POST",
      auth: false,
      body: { credential: response.credential }
    })
      .then(function (data) {
        showApp(saveSession(data));
      })
      .catch(function (err) {
        showError(err.message || "로그인에 실패했습니다.");
      });
  }

  // ------------------------------------------------------------------ tabs
  function switchTab(name) {
    var tabs = document.querySelectorAll(".tab");
    for (var i = 0; i < tabs.length; i += 1) {
      tabs[i].classList.toggle("active", tabs[i].getAttribute("data-tab") === name);
    }
    els.tabCompose.hidden = name !== "compose";
    els.tabRoom.hidden = name !== "room";
    if (name === "room") loadFeed();
  }

  // ------------------------------------------------------------------- feed
  function parseAuto(text) {
    var raw = String(text || "");
    var match = raw.match(/^\[자동 회의 (\d+)\/(\d+)\]\s*([\s\S]*)$/);
    if (!match) return { auto: false, body: raw };
    var rest = match[3];
    var cut = rest.indexOf("\n\n[직전 발언");
    var head = cut >= 0 ? rest.slice(0, cut) : rest;
    head = head.replace(/\n\n지시된 주제에 대해[\s\S]*$/, "").trim();
    var prev = null;
    var prevMatch = rest.match(/\[직전 발언 · ([^\]]+)\]\s*([\s\S]*?)(?:\n\n|$)/);
    if (prevMatch) prev = { who: prevMatch[1].trim(), text: prevMatch[2].trim() };
    return {
      auto: true,
      turn: Number(match[1]),
      total: Number(match[2]),
      body: head,
      prev: prev
    };
  }

  function timeLabel(iso) {
    if (!iso) return "";
    var date = new Date(iso);
    if (isNaN(date.getTime())) return "";
    var hh = String(date.getHours()).padStart(2, "0");
    var mm = String(date.getMinutes()).padStart(2, "0");
    return hh + ":" + mm;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function renderMessage(msg) {
    var who = person(msg.source);
    var parsed = parseAuto(msg.message);
    var article = el("article", "msg " + who.side + " " + who.cls);
    article.setAttribute("data-id", msg.id);

    var avatar = el("div", "avatar", who.emoji);
    var wrap = el("div", "bubble-wrap");
    wrap.appendChild(el("p", "who", who.name));

    if (parsed.auto && parsed.turn >= 2) {
      var collapsed = el("button", "relay-badge");
      collapsed.type = "button";
      var pending = msg.status === "pending";
      var next = nextSpeaker(msg.source);
      collapsed.textContent = pending
        ? "🤝 회의 " + parsed.turn + "/" + parsed.total + " · " + person(next).name + "에게 전달 중"
        : "🤝 회의 " + parsed.turn + "/" + parsed.total + " · 답변 완료 (펼치기)";
      collapsed.addEventListener("click", function () {
        article.classList.toggle("expanded");
      });
      wrap.appendChild(collapsed);
      var detail = el("div", "relay-body");
      if (parsed.prev) detail.appendChild(el("p", "relay-prev", "↳ " + parsed.prev.who + ": " + parsed.prev.text));
      detail.appendChild(el("p", "relay-text", parsed.body));
      wrap.appendChild(detail);
    } else {
      var bubble = el("div", "bubble");
      if (parsed.auto) {
        bubble.appendChild(el("span", "meeting-tag", "회의 " + parsed.turn + "/" + parsed.total));
      }
      bubble.appendChild(el("p", "text", parsed.body));
      wrap.appendChild(bubble);
    }

    if (msg.status === "pending") {
      wrap.appendChild(el("p", "meta pending", "대기 중 · " + timeLabel(msg.created_at)));
    } else {
      var reply = el("div", "bubble reply");
      reply.appendChild(el("p", "text", msg.reply || ""));
      wrap.appendChild(reply);
      wrap.appendChild(el("p", "meta", "완료 " + timeLabel(msg.replied_at)));
    }

    if (who.side === "right") {
      article.appendChild(wrap);
      article.appendChild(avatar);
    } else {
      article.appendChild(avatar);
      article.appendChild(wrap);
    }
    return article;
  }

  function renderFeed(messages) {
    els.messages.innerHTML = "";
    if (!messages.length) {
      els.roomEmpty.hidden = false;
      return;
    }
    els.roomEmpty.hidden = true;
    messages.forEach(function (msg) {
      els.messages.appendChild(renderMessage(msg));
    });
    els.messages.scrollTop = els.messages.scrollHeight;
  }

  function ackUnchecked(messages) {
    var ids = messages
      .filter(function (msg) {
        return !msg.acked;
      })
      .map(function (msg) {
        return msg.id;
      });
    if (!ids.length) return;
    api("/api/muse-chat/ack", { method: "POST", body: { ids: ids } }).catch(function () {
      /* 확인 처리는 실패해도 폴링을 막지 않는다 */
    });
  }

  function loadFeed() {
    if (!getSession()) return Promise.resolve();
    return api("/api/agent-chat/feed")
      .then(function (data) {
        state.messages = data.messages || [];
        renderFeed(state.messages);
        ackUnchecked(state.messages);
        state.lastPoll = Date.now();
        els.pollNote.textContent = "26초마다 자동 새로고침 · 최근 " + timeLabel(new Date().toISOString());
      })
      .catch(function () {
        /* 401은 showLogin에서 처리한다 */
      });
  }

  function startPolling() {
    if (state.polling) clearInterval(state.polling);
    state.polling = setInterval(function () {
      if (document.hidden) return;
      loadFeed();
    }, POLL_MS);
  }

  // ------------------------------------------------------------------- send
  function setStatus(message, isError) {
    els.composeStatus.textContent = message;
    els.composeStatus.hidden = false;
    els.composeStatus.classList.toggle("error", Boolean(isError));
  }

  function sendInstruction() {
    var message = els.instruction.value.trim();
    if (!message) {
      setStatus("지시 내용을 입력하세요.", true);
      return;
    }
    var target = els.target.value;
    els.send.disabled = true;
    setStatus("전달 중…", false);
    api("/api/muse-chat/send", {
      method: "POST",
      body: { message: message, target: target, meeting_turns: 1 }
    })
      .then(function (data) {
        els.instruction.value = "";
        var first = person(data.message.source);
        setStatus("⚡ " + first.name + "에게 1:1 지시가 전달되었습니다.", false);
        switchTab("room");
        loadFeed();
      })
      .catch(function (err) {
        setStatus(err.message || "전송에 실패했습니다.", true);
      })
      .then(function () {
        els.send.disabled = false;
      });
  }

  function setMeetingStatus(message, isError) {
    if (!els.meetingStatus) return;
    els.meetingStatus.textContent = message;
    els.meetingStatus.hidden = false;
    els.meetingStatus.classList.toggle("error", Boolean(isError));
  }

  function sendMeeting() {
    var topic = els.meetingTopic ? els.meetingTopic.value.trim() : "";
    if (!topic) {
      setMeetingStatus("회의 안건을 입력하세요.", true);
      return;
    }
    if (els.sendMeeting) els.sendMeeting.disabled = true;
    setMeetingStatus("4인 회의 소집 중…", false);
    api("/api/muse-chat/send", {
      method: "POST",
      body: { message: topic, target: "auto", meeting_turns: 4 }
    })
      .then(function () {
        if (els.meetingTopic) els.meetingTopic.value = "";
        setMeetingStatus("📢 4인 회의가 소집되었습니다. (뮤즈 ➔ 인스팅트 ➔ 피클 ➔ 제미나이)", false);
        loadFeed();
      })
      .catch(function (err) {
        setMeetingStatus(err.message || "회의 소집에 실패했습니다.", true);
      })
      .then(function () {
        if (els.sendMeeting) els.sendMeeting.disabled = false;
      });
  }

  // ------------------------------------------------------------------- init
  function init() {
    els.gate = $("login-gate");
    els.app = $("app");
    els.gButton = $("g_id_button");
    els.loginError = $("login-error");
    els.userEmail = $("user-email");
    els.tabs = document.querySelector(".tabs");
    els.tabCompose = $("tab-compose");
    els.tabRoom = $("tab-room");
    els.instruction = $("instruction");
    els.target = $("target");
    els.send = $("send");
    els.composeStatus = $("compose-status");
    els.meetingTopic = $("meeting-topic");
    els.sendMeeting = $("send-meeting");
    els.meetingStatus = $("meeting-status");
    els.messages = $("messages");
    els.roomEmpty = $("room-empty");
    els.pollNote = $("poll-note");
    els.refresh = $("refresh");
    els.logout = $("logout");

    document.querySelector(".tabs").addEventListener("click", function (event) {
      var tab = event.target.closest(".tab");
      if (tab) switchTab(tab.getAttribute("data-tab"));
    });
    els.send.addEventListener("click", sendInstruction);
    if (els.sendMeeting) els.sendMeeting.addEventListener("click", sendMeeting);
    els.refresh.addEventListener("click", loadFeed);
    els.logout.addEventListener("click", function () {
      showLogin("로그아웃했습니다.");
    });
    els.instruction.addEventListener("keydown", function (event) {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") sendInstruction();
    });
    if (els.meetingTopic) {
      els.meetingTopic.addEventListener("keydown", function (event) {
        if ((event.metaKey || event.ctrlKey) && event.key === "Enter") sendMeeting();
      });
    }

    document.querySelectorAll(".chip[data-meeting]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (els.meetingTopic) {
          els.meetingTopic.value = btn.getAttribute("data-meeting") || "";
          els.meetingTopic.focus();
        }
      });
    });

    initGoogle();

    var session = getSession();
    if (session) showApp(session);
    else els.gate.hidden = false;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
