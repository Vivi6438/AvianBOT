"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { birdMedia, type BirdMedia } from "@/data/birds";

type ChatMessage = {
  role: "user" | "assistant";
  text: string;
  birdSlug?: string;
  showImage?: boolean;
  showAudio?: boolean;
};

function normalizeText(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d").replace(/[^a-z0-9]+/g, " ").trim();
}

type PendingChoice = { slugs: string[]; image: boolean; audio: boolean };

function mentionedBirds(text: string) {
  const query = ` ${normalizeText(text)} `;
  const matches = birdMedia.flatMap(bird => bird.names.map(name => ({ bird, name: normalizeText(name) })))
    .filter(item => item.name && query.includes(` ${item.name} `));
  const precise = matches.filter(item => !matches.some(other =>
    other.name.length > item.name.length && ` ${other.name} `.includes(` ${item.name} `)));
  return birdMedia.filter(bird => precise.some(item => item.bird.slug === bird.slug));
}

function requestDetails(
  text: string,
  currentSlug: string,
  pending: PendingChoice | null
) {
  const normalized = normalizeText(text);

  // Người dùng yêu cầu xem ảnh
  const image =
    /\b(anh|hinh|photo|image|picture)\b/.test(
      normalized.replace(/tieng anh/g, "")
    ) ||
    /\b(cho toi xem|cho minh xem|cho em xem|xem cho toi|xem cho minh|xem di|cho xem)\b/.test(
      normalized
    );

  // Người dùng yêu cầu nghe âm thanh
  const audio =
    /\b(tieng|nghe|am thanh|voice|audio|sound)\b/.test(
      normalized.replace(/tieng anh/g, "")
    );

  // Tìm loài chim được nhắc trực tiếp trong câu hiện tại
  let candidates = mentionedBirds(text);

  // Xác định đây có phải câu hỏi tiếp nối hay không
  const followup =
    ((image || audio) && candidates.length === 0) ||
    /^(anh|hinh|hinh anh|anh dau|hinh dau|tieng|tieng keu|tieng hot|am thanh|nghe|cho xem|cho toi xem|cho minh xem|cho em xem|xem di|ok|duoc|uh|u|co|vay)$/.test(
      normalized
    ) ||
    /\b(no|loai nay|con nay)\b/.test(normalized);

  /*
   * NGUYÊN TẮC:
   *
   * 1. Nếu câu hiện tại nhắc CHIM MỚI → ưu tiên chim mới.
   * 2. Nếu câu hiện tại không nhắc chim → dùng currentBird.
   */

  let selected =
    candidates.length === 1
      ? candidates[0]
      : undefined;

  // Nếu người dùng không nhắc loài mới,
  // sử dụng loài chim đang được nói đến trước đó.
  if (!selected && followup && currentSlug) {
    selected = birdMedia.find(
      bird => bird.slug === currentSlug
    );
  }

  // Nếu đang chờ người dùng chọn một loài
  if (!selected && pending && followup && pending.slugs.length === 1) {
    selected = birdMedia.find(
      bird => bird.slug === pending.slugs[0]
    );
  }

  // Tìm tên loài gần đúng nếu người dùng viết thiếu
  const shortName = normalized
    .replace(
      /\b(hinh anh|am thanh|cho toi|cho minh|cho em|cho xem|xem|nghe|anh|hinh|tieng|photo|image|picture|audio|sound|voice|cua|con|loai|chim|nhe|nha|ok|duoc|uh|u|co|nay|no)\b/g,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();

  if (!selected && shortName) {
    const matched = birdMedia.filter(bird =>
      bird.names.some(name =>
        normalizeText(name).includes(shortName)
      )
    );

    if (matched.length === 1) {
      selected = matched[0];
      candidates = matched;
    }
  }

  // Nếu người dùng nhập một loài mới,
  // loại tên loài đó khỏi phần câu hỏi còn lại.
  let rest = normalized;

  if (selected) {
    const aliases = [...selected.names]
      .map(normalizeText)
      .sort((a, b) => b.length - a.length);

    for (const name of aliases) {
      rest = ` ${rest} `
        .replace(` ${name} `, " ")
        .trim();
    }
  }

  rest = rest
    .replace(
      /\b(hinh anh|am thanh|cho toi|cho minh|cho em|loai nay|con nay|cho|toi|minh|em|xem|nghe|anh|hinh|tieng|keu|hot|photo|image|picture|audio|sound|voice|cua|con|loai|chim|no|nay|dau|co|khong|nhe|nha|voi|va|ok|duoc|uh|u)\b/g,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();

  const wantsImage = image || (!!pending?.image && followup);
const wantsAudio = audio || (!!pending?.audio && followup);

  const mediaOnly =
    !rest && (wantsImage || wantsAudio);

    return {
    candidates,
    selected,
    wantsImage,
    wantsAudio,
    mediaOnly
  };
}

type View = "home" | "birds" | "about";

const featuredBirds = ["bong-chanh", "chao-mao", "bach-thanh-nau"]
  .map(slug => birdMedia.find(bird => bird.slug === slug))
  .filter((bird): bird is BirdMedia => !!bird);

const pageSize = 6;

function birdName(bird: BirdMedia) {
  return bird.names[0].charAt(0).toLocaleUpperCase("vi") + bird.names[0].slice(1);
}

function BirdCard({ bird, onSelect, disabled }: {
  bird: BirdMedia;
  onSelect: (bird: BirdMedia) => void;
  disabled: boolean;
}) {
  return (
    <button type="button" className="bird-card" onClick={() => onSelect(bird)}
      disabled={disabled} aria-label={`Tìm hiểu về ${birdName(bird)}, xem ảnh và nghe tiếng chim`}>
      {bird.image && <img className="bird-photo" src={encodeURI(bird.image)}
        alt={birdName(bird)} loading="lazy" />}
      <span className="bird-content">
        <span className="bird-name">{birdName(bird)}</span>
        <span className="bird-english">{bird.names[1] || "Khám phá loài chim"}</span>
      </span>
    </button>
  );
}

export default function Home() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentBird, setCurrentBird] = useState("");
  const [pendingChoice, setPendingChoice] = useState<PendingChoice | null>(null);
  const [view, setView] = useState<View>("home");
  const [birdSearch, setBirdSearch] = useState("");
  const [birdPage, setBirdPage] = useState(0);
  const chatRef = useRef<HTMLElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const sendingRef = useRef(false);

  useEffect(() => {
    if (!messages.length && !loading) return;
    const timeout = setTimeout(() => {
      const panel = chatScrollRef.current;
      if (panel) panel.scrollTo({ top: panel.scrollHeight, behavior: "smooth" });
    }, 100);
    return () => clearTimeout(timeout);
  }, [messages, loading]);

  async function sendMessage(customMessage?: string) {
    const text = (customMessage ?? message).trim();
    if (!text || sendingRef.current) return;
    sendingRef.current = true;

    const request = requestDetails(text, currentBird, pendingChoice);
    let selectedBird = request.selected;
    const { wantsImage, wantsAudio } = request;
    const userMessage: ChatMessage = { role: "user", text };
    setMessages(prev => [...prev, userMessage]);
    setMessage("");
    setLoading(true);

    try {
      if (request.candidates.length > 1 && (wantsImage || wantsAudio || pendingChoice)) {
        setCurrentBird("");
        setPendingChoice({ slugs: request.candidates.map(bird => bird.slug), image: wantsImage, audio: wantsAudio });
        setMessages(prev => [...prev, {
          role: "assistant",
          text: "Bạn muốn chọn loài nào?\n\n" + request.candidates.map(bird => "- " + bird.names[0]).join("\n"),
        }]);
        return;
      }
      if ((wantsImage || wantsAudio) && !selectedBird) {
        setCurrentBird("");
        setPendingChoice({ slugs: birdMedia.map(bird => bird.slug), image: wantsImage, audio: wantsAudio });
        setMessages(prev => [...prev, { role: "assistant", text: "Bạn muốn xem ảnh hoặc nghe tiếng của loài nào? Hãy nhập tên loài trong danh lục." }]);
        return;
      }
      setPendingChoice(null);
      setCurrentBird(selectedBird?.slug || "");
      if (request.mediaOnly && selectedBird) {
        const parts: string[] = [];
        if (wantsImage) parts.push(selectedBird.image
          ? `Hình ảnh **${selectedBird.names[0]}** ở bên dưới.`
          : `Dữ liệu hiện chưa có ảnh của **${selectedBird.names[0]}**.`);
        if (wantsAudio) parts.push(selectedBird.audio
          ? `Bạn nhấn nút phát bên dưới để nghe tiếng **${selectedBird.names[0]}**.`
          : `Dữ liệu hiện chưa có âm thanh của **${selectedBird.names[0]}**.`);
        const mediaMessage: ChatMessage = {
          role: "assistant",
          text: parts.join("\n\n"),
          birdSlug: selectedBird.slug,
          showImage: wantsImage && !!selectedBird.image,
          showAudio: wantsAudio && !!selectedBird.audio,
        };
        setMessages(prev => [...prev, mediaMessage]);
        return;
      }
      const apiMessage = selectedBird ? {
        ...userMessage,
        text: `${text}\n\n[Loài đang được người dùng hỏi: ${selectedBird.names[0]}]`,
      } : userMessage;
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [...messages, apiMessage] }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Có lỗi xảy ra.");
      if (typeof data.reply !== "string") throw new Error("Phản hồi không hợp lệ.");

      if (!selectedBird) {
        const replyBirds = mentionedBirds(data.reply);
        if (replyBirds.length === 1) selectedBird = replyBirds[0];
        if (replyBirds.length > 1) setPendingChoice({ slugs: replyBirds.map(bird => bird.slug), image: wantsImage, audio: wantsAudio });
      }
      setCurrentBird(selectedBird?.slug || "");
      setMessages(prev => [...prev, {
        role: "assistant", text: data.reply, birdSlug: selectedBird?.slug,
        showImage: wantsImage && !!selectedBird?.image,
        showAudio: wantsAudio && !!selectedBird?.audio,
      }]);
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, {
        role: "assistant", text: "Xin lỗi, hiện tại tôi không thể trả lời.",
      }]);
    } finally {
      sendingRef.current = false;
      setLoading(false);
    }
  }

  const query = normalizeText(birdSearch);
  const filteredBirds = birdMedia.filter(bird => !query || query.split(" ").every(part =>
    normalizeText(bird.names.join(" ")).includes(part)));
  const pageCount = Math.max(1, Math.ceil(filteredBirds.length / pageSize));
  const activePage = Math.min(birdPage, pageCount - 1);
  const visibleBirds = filteredBirds.slice(activePage * pageSize, (activePage + 1) * pageSize);

  function focusChat(focusInput = false) {
    if (window.matchMedia("(max-width: 790px)").matches) {
      chatRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (focusInput) inputRef.current?.focus({ preventScroll: true });
  }

  function ask(question: string) {
    if (sendingRef.current) return;
    focusChat();
    void sendMessage(question);
  }

  function selectBird(bird: BirdMedia) {
    ask(`Hãy giới thiệu về chim ${bird.names[0]} và cho tôi xem hình ảnh, nghe tiếng của loài này.`);
  }

  function resetChat() {
    if (sendingRef.current) return;
    setMessages([]);
    setMessage("");
    setCurrentBird("");
    setPendingChoice(null);
    if (chatScrollRef.current) chatScrollRef.current.scrollTop = 0;
    focusChat(true);
  }

  return (
    <div className="site">
      <header className="header">
        <button className="brand" type="button" onClick={() => setView("home")} aria-label="AvianBOT, trang chủ">
          <img src="/images/avianbot-logo.png" alt="" />
          <span><strong>avian<span className="brand-accent">bot.</span></strong><small>HỒ SÔNG ĐẦM</small></span>
        </button>
        <nav aria-label="Điều hướng chính" className="navigation">
          {([{ id: "home", label: "Khám phá" }, { id: "birds", label: "Thư viện chim" }, { id: "about", label: "Về Avian" }] as const).map(item => (
            <button key={item.id} type="button" className={`nav-item ${view === item.id ? "active" : ""}`}
              aria-current={view === item.id ? "page" : undefined} onClick={() => setView(item.id)}>
              {item.label}
            </button>
          ))}
        </nav>
        <button className="live-link" type="button" onClick={() => focusChat(true)}>Trò chuyện với Avian</button>
      </header>
      <main className="workspace">
        <div className="editorial">
          {view === "home" && (
            <section className="view home-view" aria-labelledby="hero-title">
              <div className="hero">
                <img className="hero-image" src="/design/wetland.webp"
                  alt="Ảnh minh họa đầm nước bình yên với cò trắng, lau sậy và ánh bình minh" fetchPriority="high" />
                <div className="hero-shade"></div>
                <div className="hero-content">
                  <span className="eyebrow hero-label">THẾ GIỚI CHIM · HỒ SÔNG ĐẦM</span>
                  <h1 id="hero-title">Lắng nghe<br />thiên nhiên.</h1>
                  <p>Mỗi tiếng chim kể một câu chuyện. Cùng Avian khám phá những điều kỳ thú quanh hồ.</p>
                  <button className="hero-cta" type="button" onClick={() => ask("Hãy giới thiệu về hệ sinh thái Hồ Sông Đầm.")} disabled={loading}>
                    Khám phá cùng Avian
                  </button>
                </div>
                <span className="image-caption">Ảnh thiên nhiên minh họa</span>
              </div>
              <div className="featured-heading">
                <div><span className="eyebrow section-eyebrow">NHẬN DIỆN THẾ GIỚI CHIM</span>
                  <h2>Những người bạn có cánh</h2></div>
                <button className="text-link" type="button" onClick={() => setView("birds")}>Xem thư viện</button>
              </div>
              <div className="bird-strip">
                {featuredBirds.map(bird => <BirdCard key={bird.slug} bird={bird} onSelect={selectBird} disabled={loading} />)}
              </div>
            </section>
          )}
          {view === "birds" && (
            <section className="view library-view" aria-labelledby="library-title">
              <div className="library-top">
                <span className="eyebrow section-eyebrow">THƯ VIỆN CHIM</span>
                <h1 id="library-title">Một thế giới đầy sắc màu.</h1>
                <p>Khám phá {birdMedia.length} loài chim có trong danh mục AvianBOT. Chọn một loài để xem ảnh, nghe tiếng và trò chuyện.</p>
                <label htmlFor="bird-search" className="search-label">Tìm loài chim</label>
                <div className="search-box"><span aria-hidden="true">⌕</span>
                  <input id="bird-search" type="search" value={birdSearch}
                    onChange={e => { setBirdSearch(e.target.value); setBirdPage(0); }}
                    placeholder="Tên tiếng Việt, Anh hoặc khoa học…" autoComplete="off" />
                </div>
              </div>
              <div className="library-results" aria-live="polite">
                <span>{filteredBirds.length} loài chim</span>
                {filteredBirds.length > 0 && <span>Trang {activePage + 1} / {pageCount}</span>}
              </div>
              <div className="library-grid">
                {visibleBirds.map(bird => <BirdCard key={bird.slug} bird={bird} onSelect={selectBird} disabled={loading} />)}
                {filteredBirds.length === 0 && <p className="empty">Không tìm thấy loài chim phù hợp. Bạn hãy thử tên khác.</p>}
              </div>
              {pageCount > 1 && <div className="pagination">
                <button type="button" disabled={activePage === 0} onClick={() => setBirdPage(activePage - 1)}>Trang trước</button>
                <button type="button" disabled={activePage + 1 >= pageCount} onClick={() => setBirdPage(activePage + 1)}>Trang tiếp</button>
              </div>}
            </section>
          )}
          {view === "about" && (
            <section className="view about-view" aria-labelledby="about-title">
              <div className="about-hero">
                <div className="about-text">
                  <span className="eyebrow hero-label">NGƯỜI BẠN ĐỒNG HÀNH</span>
                  <h1 id="about-title">Xin chào,<br />tôi là Avian.</h1>
                  <p>Tôi là trợ lý giúp bạn khám phá thế giới chim tại Hồ Sông Đầm, từ tên gọi, hình ảnh đến tiếng hót.</p>
                  <button className="hero-cta" type="button" onClick={() => ask("Hãy giới thiệu về trợ lý AvianBOT.")} disabled={loading}>
                    Trò chuyện với Avian
                  </button>
                </div>
                <div className="robot-art"><div className="robot-halo"></div>
                  <img src="/images/avian-robot.png" alt="Linh vật robot của AvianBOT" />
                </div>
              </div>
              <div className="about-bottom">
                <div className="about-feature"><strong>Quan sát</strong><p>Nhận diện loài chim qua hình ảnh và tên gọi.</p></div>
                <div className="about-feature"><strong>Lắng nghe</strong><p>Khám phá âm thanh đặc trưng của các loài chim.</p></div>
                <div className="about-feature"><strong>Tìm hiểu</strong><p>Bắt đầu câu hỏi về chim và hệ sinh thái quanh hồ.</p></div>
              </div>
            </section>
          )}
        </div>
        <aside className="chat" id="chat" ref={chatRef} aria-label="Trò chuyện với Avian">
          <div className="chat-header">
            <div className="chat-avatar"><img src="/images/avianbot-logo.png" alt="" /></div>
            <div className="chat-title"><h2>Avian</h2><span>Trợ lý khám phá thiên nhiên</span></div>
            <button className="reset-chat" type="button" onClick={resetChat} disabled={loading}
              aria-label="Bắt đầu cuộc trò chuyện mới" title="Bắt đầu cuộc trò chuyện mới"><span aria-hidden="true">↻</span></button>
          </div>
          <div className="chat-scroll" ref={chatScrollRef} role="log" aria-label="Nội dung hội thoại" aria-live="polite">
            {messages.length === 0 && <>
              <div className="welcome">
                <div className="welcome-portrait"><img src="/images/avian-robot.png" alt="Avian đang chào bạn" /></div>
                <h3>Chào bạn!</h3>
                <p>Tôi là Avian, người bạn đồng hành giúp bạn khám phá thế giới chim tại Hồ Sông Đầm.</p>
              </div>
              <div className="starter">
                <p className="starter-label">Bạn muốn tìm hiểu điều gì?</p>
                <button className="suggestion" type="button" disabled={loading}
                  onClick={() => ask("Hãy giới thiệu về hệ sinh thái Hồ Sông Đầm.")}>
                  <span className="prompt-icon" aria-hidden="true">◎</span>
                  <span>Khám phá Hồ Sông Đầm<small>Tìm hiểu về hệ sinh thái quanh hồ</small></span>
                  <span className="prompt-plus" aria-hidden="true">+</span>
                </button>
                <button className="suggestion" type="button" disabled={loading}
                  onClick={() => ask("Hãy giới thiệu về trợ lý AvianBOT.")}>
                  <span className="prompt-icon robot-icon"><img src="/images/avianbot-logo.png" alt="" /></span>
                  <span>Giới thiệu trợ lý AvianBOT<small>Làm quen với người bạn mới</small></span>
                  <span className="prompt-plus" aria-hidden="true">+</span>
                </button>
              </div>
            </>}
            <div className="messages">
              {messages.map((msg, index) => {
                const bird = birdMedia.find(item => item.slug === msg.birdSlug);
                return (
                  <div key={index} className={`message ${msg.role}`}>
                    {msg.role === "assistant" && <img src="/images/avianbot-logo.png" alt="AvianBOT" className="message-avatar" />}
                    {msg.role === "assistant" ? (
                      <div className="message-bubble">
                        <div className="markdown-response"><ReactMarkdown>{msg.text}</ReactMarkdown></div>
                        {msg.showImage && bird?.image && (
                          <img src={encodeURI(bird.image)} alt={bird.names[0]} className="message-image" />
                        )}
                        {msg.showAudio && bird?.audio && (
                          <audio key={bird.slug} controls preload="none" aria-label={`Nghe tiếng ${birdName(bird)}`}>
                            <source src={encodeURI(bird.audio)} />
                          </audio>
                        )}
                      </div>
                    ) : <div className="message-bubble">{msg.text}</div>}
                  </div>
                );
              })}
              {loading && <div className="message assistant">
                <img src="/images/avianbot-logo.png" alt="AvianBOT" className="message-avatar" />
                <div className="message-bubble thinking"><span className="typing-dot"></span><span className="typing-dot"></span><span className="typing-dot"></span>Avian đang suy nghĩ…</div>
              </div>}
              <div ref={messagesEndRef} />
            </div>
          </div>
          <div className="chat-footer">
            <div className="chat-form">
              <label className="sr-only" htmlFor="message-input">Câu hỏi cho Avian</label>
              <input id="message-input" ref={inputRef} value={message} onChange={e => setMessage(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent.isComposing) sendMessage(); }}
                placeholder="Hỏi Avian về thế giới chim…" autoComplete="off" />
              <button type="button" className="send-button" onClick={() => sendMessage()} disabled={loading || !message.trim()}>Gửi</button>
            </div>
          </div>
        </aside>
      </main>
      <footer className="footer">
        <span>AvianBOT · Khám phá thiên nhiên qua từng tiếng chim</span>
        <span>Hồ Sông Đầm</span>
      </footer>
    </div>
  );
}
