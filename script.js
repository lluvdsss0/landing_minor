(() => {
  "use strict";

  const doc = document;
  const root = doc.documentElement;
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const wait = (duration) => new Promise((resolve) => window.setTimeout(resolve, duration));

  root.classList.add("js");

  function relativeRect(element, container) {
    const elementRect = element.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    return {
      left: elementRect.left - containerRect.left,
      right: elementRect.right - containerRect.left,
      top: elementRect.top - containerRect.top,
      bottom: elementRect.bottom - containerRect.top,
      width: elementRect.width,
      height: elementRect.height,
    };
  }

  function createSvgElement(name, attributes) {
    const element = doc.createElementNS(SVG_NS, name);
    Object.entries(attributes).forEach(([attribute, value]) => element.setAttribute(attribute, value));
    return element;
  }

  function createArc(layer, section, resolveCurve, strokeWidth = 1.7) {
    const svg = createSvgElement("svg", {
      class: "arc-instance",
      "aria-hidden": "true",
      preserveAspectRatio: "none",
    });
    const path = createSvgElement("path", {
      class: "arc-path",
      "stroke-width": strokeWidth,
    });
    const arrow = createSvgElement("polygon", {
      class: "arc-arrow",
      points: "0,0 -12,-5 -9,0 -12,5",
    });

    svg.append(path, arrow);
    layer.append(svg);

    const arc = {
      svg,
      path,
      arrow,
      section,
      resolveCurve,
      length: 0,
      progress: 0,
      complete: false,
      playing: false,
      token: 0,
    };

    arc.setGeometry = () => {
      const width = section.clientWidth;
      const height = section.clientHeight;
      const curve = resolveCurve(section);

      if (!width || !height || !curve) return false;

      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
      svg.setAttribute("width", width);
      svg.setAttribute("height", height);
      path.setAttribute(
        "d",
        `M ${curve.from.x} ${curve.from.y} C ${curve.control1.x} ${curve.control1.y}, ${curve.control2.x} ${curve.control2.y}, ${curve.to.x} ${curve.to.y}`,
      );
      arc.length = path.getTotalLength();
      path.style.strokeDasharray = `${arc.length}`;
      path.style.strokeDashoffset = `${arc.length * (1 - arc.progress)}`;
      arc.setArrow(arc.progress);
      return true;
    };

    arc.setArrow = (progress) => {
      if (!arc.length) return;
      const distance = Math.max(0, Math.min(arc.length, arc.length * progress));
      const point = path.getPointAtLength(distance);
      const previous = path.getPointAtLength(Math.max(0, distance - 2));
      const angle = Math.atan2(point.y - previous.y, point.x - previous.x) * (180 / Math.PI);
      arrow.setAttribute("transform", `translate(${point.x} ${point.y}) rotate(${angle})`);
      arrow.style.opacity = progress > 0.01 ? "1" : "0";
    };

    arc.showStatic = () => {
      arc.token += 1;
      arc.playing = false;
      arc.progress = 1;
      arc.complete = true;
      if (arc.setGeometry()) {
        path.style.strokeDashoffset = "0";
        arc.setArrow(1);
        svg.style.opacity = "1";
      }
    };

    arc.play = async (drawDuration = 1150, holdDuration = 120, fadeDuration = 400) => {
      const token = ++arc.token;
      arc.playing = true;
      arc.complete = false;
      arc.progress = 0;
      if (!arc.setGeometry()) {
        arc.playing = false;
        return;
      }

      svg.style.transition = "none";
      svg.style.opacity = "1";
      path.style.strokeDashoffset = `${arc.length}`;
      arc.setArrow(0);

      await new Promise((resolve) => {
        const startedAt = performance.now();
        const tick = (now) => {
          if (token !== arc.token) {
            resolve();
            return;
          }
          arc.progress = Math.min(1, (now - startedAt) / drawDuration);
          path.style.strokeDashoffset = `${arc.length * (1 - arc.progress)}`;
          arc.setArrow(arc.progress);
          if (arc.progress < 1) {
            window.requestAnimationFrame(tick);
          } else {
            resolve();
          }
        };
        window.requestAnimationFrame(tick);
      });

      if (token !== arc.token) return;
      await wait(holdDuration);
      if (token !== arc.token) return;
      svg.style.transition = `opacity ${fadeDuration}ms ease`;
      svg.style.opacity = "0";
      await wait(fadeDuration);
      if (token === arc.token) {
        arc.playing = false;
        arc.complete = true;
      }
    };

    arc.setGeometry();
    return arc;
  }

  function heroCurve(section) {
    const startElement = section.querySelector(".hero-arc-start");
    const endElement = section.querySelector(".hero-arc-end");
    if (!startElement || !endElement) return null;

    const startRect = relativeRect(startElement, section);
    const endRect = relativeRect(endElement, section);
    const from = {
      x: startRect.left - 12,
      y: startRect.top + startRect.height * 0.3,
    };
    const to = {
      x: endRect.right + 10,
      y: endRect.top + endRect.height * 0.3,
    };
    const distance = Math.max(120, to.x - from.x);
    const lift = Math.min(270, Math.max(96, section.clientHeight * 0.28));
    const peak = Math.max(78, Math.min(from.y, to.y) - lift);

    return {
      from,
      to,
      control1: { x: from.x + distance * 0.23, y: peak },
      control2: { x: to.x - distance * 0.23, y: peak },
    };
  }

  function storyCurve(section, first, second, index) {
    const firstRect = relativeRect(first, section);
    const secondRect = relativeRect(second, section);
    const isMobile = window.innerWidth <= 800;

    if (isMobile) {
      const from = {
        x: firstRect.right - 24,
        y: firstRect.bottom - 7,
      };
      const to = {
        x: secondRect.left + 24,
        y: secondRect.top + 7,
      };
      const direction = index === 0 ? 1 : -1;
      return {
        from,
        to,
        control1: { x: from.x + 40 * direction, y: from.y + 42 },
        control2: { x: to.x - 34 * direction, y: to.y - 42 },
      };
    }

    if (index === 0) {
      const from = {
        x: firstRect.left + firstRect.width * 0.12,
        y: firstRect.top + firstRect.height * 0.1,
      };
      const to = {
        x: secondRect.left + secondRect.width * 0.42,
        y: secondRect.top + secondRect.height * 0.08,
      };
      return {
        from,
        to,
        control1: { x: from.x + 100, y: from.y - 145 },
        control2: { x: to.x - 175, y: to.y - 160 },
      };
    }

    const from = {
      x: firstRect.left + firstRect.width * 0.34,
      y: firstRect.bottom - firstRect.height * 0.08,
    };
    const to = {
      x: secondRect.left + secondRect.width * 0.7,
      y: secondRect.bottom - secondRect.height * 0.1,
    };
    return {
      from,
      to,
      control1: { x: from.x + 52, y: from.y + 155 },
      control2: { x: to.x - 150, y: to.y + 155 },
    };
  }

  const hero = doc.querySelector(".hero");
  const story = doc.querySelector(".story");
  const heroArc = hero && createArc(hero.querySelector(".hero-arc-layer"), hero, heroCurve, 2);
  const storyCards = story ? [...story.querySelectorAll(".story-card")] : [];
  const storyArcOne = story && createArc(
    story.querySelector(".story-arc-layer"),
    story,
    (section) => storyCurve(section, storyCards[0], storyCards[1], 0),
    1.5,
  );
  const storyArcTwo = story && createArc(
    story.querySelector(".story-arc-layer"),
    story,
    (section) => storyCurve(section, storyCards[1], storyCards[2], 1),
    1.5,
  );

  async function playStory() {
    if (!story || story.dataset.started === "true") return;
    story.dataset.started = "true";

    if (prefersReducedMotion) {
      storyCards.forEach((card) => card.classList.add("is-visible"));
      storyArcOne?.showStatic();
      storyArcTwo?.showStatic();
      return;
    }

    storyCards[0]?.classList.add("is-visible", "is-wobbling");
    await wait(160);
    storyCards[0]?.classList.remove("is-wobbling");
    await storyArcOne?.play(1150, 120, 400);
    storyCards[1]?.classList.add("is-visible", "is-wobbling");
    await wait(160);
    storyCards[1]?.classList.remove("is-wobbling");
    await storyArcTwo?.play(1150, 120, 400);
    storyCards[2]?.classList.add("is-visible", "is-wobbling");
    await wait(160);
    storyCards[2]?.classList.remove("is-wobbling");
  }

  const storyObserver = story && "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) playStory();
      }, { threshold: 0.18 })
    : null;
  storyObserver?.observe(story);

  function toggleTag(tag, active) {
    const mark = tag.querySelector(".tag-mark");
    if (!mark) return;
    tag.classList.add("is-changing");
    tag.classList.toggle("tag-blue", active);
    tag.classList.toggle("tag-dark", !active);
    mark.textContent = active ? "＋" : "×";
    window.setTimeout(() => tag.classList.remove("is-changing"), 360);
  }

  const topicCard = doc.querySelector('[data-card-animation="topics"]');
  const topicState = { visible: false, timer: 0, active: false };

  function scheduleTopicTags() {
    if (prefersReducedMotion || !topicState.visible) return;
    window.clearTimeout(topicState.timer);
    topicState.timer = window.setTimeout(() => {
      topicState.active = !topicState.active;
      toggleTag(topicCard.querySelector('[data-tag="analytics"]'), !topicState.active);
      toggleTag(topicCard.querySelector('[data-tag="macro"]'), !topicState.active);
      toggleTag(topicCard.querySelector('[data-tag="frontend"]'), topicState.active);
      toggleTag(topicCard.querySelector('[data-tag="mvp"]'), topicState.active);
      scheduleTopicTags();
    }, 2600);
  }

  const stackCard = doc.querySelector('[data-card-animation="stack"]');
  const stackSheets = stackCard ? [...stackCard.querySelectorAll(".stack-sheet")] : [];
  const stackState = { visible: false, order: stackSheets, timer: 0, running: false };
  const stackPositions = [
    { y: 0, rotation: -5, z: 5, color: "#ffffff" },
    { y: 8, rotation: 3, z: 4, color: "#5eafff" },
    { y: 14, rotation: 6, z: 3, color: "#1595ff" },
    { y: 20, rotation: 9, z: 2, color: "#73baff" },
    { y: 25, rotation: 12, z: 1, color: "#b7dcff" },
  ];

  function setSheetPosition(sheet, position, animate) {
    const settings = stackPositions[position];
    if (!settings) return;
    if (!animate) sheet.style.transition = "none";
    sheet.style.setProperty("--sheet-y", `${settings.y}px`);
    sheet.style.setProperty("--sheet-rotation", `${settings.rotation}deg`);
    sheet.style.setProperty("--sheet-z", settings.z);
    sheet.style.setProperty("--sheet-color", settings.color);
    sheet.classList.toggle("is-active", position === 0);
    if (!animate) {
      window.requestAnimationFrame(() => {
        sheet.style.transition = "";
      });
    }
  }

  function resetStack() {
    if (!stackCard) return;
    stackState.order = [...stackSheets];
    stackState.order.forEach((sheet, position) => {
      sheet.classList.remove("is-leaving");
      setSheetPosition(sheet, position, false);
    });
  }

  function scheduleStack() {
    if (prefersReducedMotion || !stackState.visible) return;
    window.clearTimeout(stackState.timer);
    stackState.timer = window.setTimeout(cycleStack, 2500);
  }

  function cycleStack() {
    if (prefersReducedMotion || !stackState.visible || stackState.running || stackState.order.length < 2) return;
    stackState.running = true;
    const leaving = stackState.order[0];
    leaving.classList.add("is-leaving");
    stackState.order.slice(1).forEach((sheet, position) => setSheetPosition(sheet, position, true));

    window.setTimeout(() => {
      const moved = stackState.order.shift();
      if (moved) {
        stackState.order.push(moved);
        moved.classList.remove("is-leaving");
        setSheetPosition(moved, stackState.order.length - 1, false);
      }
      stackState.running = false;
      scheduleStack();
    }, 340);
  }

  resetStack();

  const questionCard = doc.querySelector('[data-card-animation="questions"]');
  const questionTrack = questionCard?.querySelector(".question-track");
  const questionState = { visible: false, token: 0, running: false };

  function resetQuestions() {
    if (!questionTrack) return;
    const original = [...questionTrack.querySelectorAll(":scope > span")].sort((a, b) => Number(a.dataset.order || 0) - Number(b.dataset.order || 0));
    original.forEach((item, index) => {
      item.dataset.order = index;
      item.classList.toggle("is-visible", prefersReducedMotion || index === 0);
      questionTrack.append(item);
    });
    questionTrack.style.transition = "none";
    questionTrack.style.transform = "translateY(0)";
    window.requestAnimationFrame(() => {
      questionTrack.style.transition = "";
    });
  }

  async function runQuestions() {
    if (!questionTrack || prefersReducedMotion || questionState.running) return;
    questionState.running = true;
    const token = ++questionState.token;
    resetQuestions();
    const items = [...questionTrack.querySelectorAll(":scope > span")];

    for (let index = 1; index < items.length; index += 1) {
      await wait(440);
      if (!questionState.visible || token !== questionState.token) {
        questionState.running = false;
        return;
      }
      items[index].classList.add("is-visible");
    }

    while (questionState.visible && token === questionState.token) {
      await wait(1600);
      if (!questionState.visible || token !== questionState.token) break;
      const first = questionTrack.firstElementChild;
      if (!first) break;
      const step = first.getBoundingClientRect().height + 7;
      questionTrack.style.transform = `translateY(-${step}px)`;
      await wait(340);
      if (!questionState.visible || token !== questionState.token) break;
      questionTrack.style.transition = "none";
      questionTrack.append(first);
      questionTrack.style.transform = "translateY(0)";
      window.requestAnimationFrame(() => {
        questionTrack.style.transition = "";
      });
    }
    questionState.running = false;
  }

  resetQuestions();

  const symbolCard = doc.querySelector('[data-card-animation="symbols"]');
  const symbolItems = symbolCard ? [...symbolCard.querySelectorAll(".symbols i")] : [];
  const symbolState = { visible: false, timer: 0 };

  function flipSymbols() {
    if (prefersReducedMotion || !symbolState.visible || !symbolItems.length) return;
    const count = Math.random() > 0.72 ? 2 : 1;
    const selected = [...symbolItems].sort(() => Math.random() - 0.5).slice(0, count);
    selected.forEach((item) => {
      item.classList.add("is-changing");
      window.setTimeout(() => {
        item.textContent = item.textContent === "＋" ? "×" : "＋";
        item.classList.remove("is-changing");
      }, 145);
    });
    symbolState.timer = window.setTimeout(flipSymbols, 300 + Math.random() * 480);
  }

  const animatedCards = [topicCard, stackCard, questionCard, symbolCard].filter(Boolean);

  function handleCardVisibility(card, visible) {
    const nextVisibility = String(visible);
    if (card.dataset.visibility === nextVisibility) return;
    card.dataset.visibility = nextVisibility;

    const kind = card.dataset.cardAnimation;
    if (kind === "topics") {
      topicState.visible = visible;
      if (visible) scheduleTopicTags();
      else window.clearTimeout(topicState.timer);
    }

    if (kind === "stack") {
      stackState.visible = visible;
      if (visible) scheduleStack();
      else window.clearTimeout(stackState.timer);
    }

    if (kind === "questions") {
      questionState.visible = visible;
      questionState.token += 1;
      if (visible) runQuestions();
      else questionState.running = false;
    }

    if (kind === "symbols") {
      symbolState.visible = visible;
      if (visible) flipSymbols();
      else window.clearTimeout(symbolState.timer);
    }
  }

  const cardObserver = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          handleCardVisibility(entry.target, entry.isIntersecting);
        });
      }, { threshold: 0.22 })
    : null;

  animatedCards.forEach((card) => cardObserver?.observe(card));

  let visibilityFrame = 0;
  function checkCardVisibility() {
    visibilityFrame = 0;
    animatedCards.forEach((card) => {
      const rect = card.getBoundingClientRect();
      const visiblePixels = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
      handleCardVisibility(card, visiblePixels > rect.height * 0.22);
    });
  }

  window.addEventListener("scroll", () => {
    if (!visibilityFrame) visibilityFrame = window.requestAnimationFrame(checkCardVisibility);
  }, { passive: true });
  window.addEventListener("resize", checkCardVisibility, { passive: true });
  checkCardVisibility();

  const mvpCard = doc.querySelector(".topic-card-mvp");
  const starBadge = mvpCard?.querySelector(".star-badge");
  starBadge?.addEventListener("click", () => {
    const isOpen = starBadge.getAttribute("aria-expanded") === "true";
    starBadge.setAttribute("aria-expanded", String(!isOpen));
    mvpCard.classList.toggle("tooltip-open", !isOpen);
  });

  doc.addEventListener("pointerdown", (event) => {
    if (!mvpCard?.contains(event.target)) {
      mvpCard?.classList.remove("tooltip-open");
      starBadge?.setAttribute("aria-expanded", "false");
    }
  });

  function updateGeometry() {
    heroArc?.setGeometry();
    storyArcOne?.setGeometry();
    storyArcTwo?.setGeometry();
  }

  let resizeFrame = 0;
  window.addEventListener("resize", () => {
    window.cancelAnimationFrame(resizeFrame);
    resizeFrame = window.requestAnimationFrame(updateGeometry);
  }, { passive: true });

  if ("ResizeObserver" in window) {
    const layoutObserver = new ResizeObserver(() => {
      updateGeometry();
      checkCardVisibility();
    });
    [hero, story].filter(Boolean).forEach((section) => layoutObserver.observe(section));
  }

  const fontReady = document.fonts?.ready || Promise.resolve();
  fontReady.then(() => {
    updateGeometry();
    if (prefersReducedMotion) {
      heroArc?.showStatic();
    } else {
      heroArc?.play(1200, 130, 400);
    }
  });

})();
