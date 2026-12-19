// Mobile menu
const burger = document.getElementById('burger');
const nav = document.getElementById('nav');

burger.addEventListener('click', () => {
  const open = nav.classList.toggle('is-open');
  burger.setAttribute('aria-expanded', String(open));
});

nav.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    nav.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
  });
});

// Reveal on scroll
const revealItems = document.querySelectorAll('.reveal');

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealItems.forEach((el) => observer.observe(el));
} else {
  revealItems.forEach((el) => el.classList.add('is-visible'));
}

// Price calculator
const calc = document.getElementById('calc');

if (calc) {
  const PLATFORMS = {
    direct: { name: 'Яндекс Директ', currency: 'rub', setup: 8000 },
    tg: { name: 'Telegram Ads', currency: 'rub', setup: 6000 },
  };
  // Monthly management fee by ad budget; null = negotiable
  const TIERS = {
    rub: [[100000, 10000], [200000, 15000], [400000, 30000], [700000, 45000]],
    usd: [[1000, 120], [2000, 180], [4000, 350], [7000, 500]],
  };
  const AUDIT_PRICE = 3000;

  const money = (value, currency) => (currency === 'usd'
    ? `$${value.toLocaleString('ru-RU')}`
    : `${value.toLocaleString('ru-RU')} ₽`);

  const budgetLabel = (value, max, currency) => (value >= max
    ? `от ${money(max - (currency === 'usd' ? 100 : 10000), currency)}`
    : money(value, currency));

  const manageFee = (budget, currency) => {
    const tier = TIERS[currency].find(([limit]) => budget <= limit);
    return tier ? tier[1] : null;
  };

  const linesEl = calc.querySelector('.calc__lines');
  const totalEl = calc.querySelector('.calc__total-value');
  const totalLabelEl = calc.querySelector('.calc__total span');
  const monthlyEl = calc.querySelector('.calc__monthly');
  const ctaEl = calc.querySelector('.calc__cta');
  const auditEl = calc.querySelector('[name="audit"]');

  const sumText = (sums, negotiable) => {
    const parts = [];
    if (sums.rub) parts.push(money(sums.rub, 'rub'));
    if (sums.usd) parts.push(money(sums.usd, 'usd'));
    if (!parts.length) return negotiable ? 'договорная' : '0 ₽';
    return parts.join(' + ') + (negotiable ? ' + договорная часть' : '');
  };

  const platformInputs = [...calc.querySelectorAll('[name="platform"]')];
  let savedPlatforms = null;

  const update = () => {
    const service = calc.querySelector('[name="service"]:checked').value;
    const auditOnly = service === 'audit';

    // Audit is offered for Yandex Direct only
    if (auditOnly && !savedPlatforms) {
      savedPlatforms = platformInputs.filter((el) => el.checked).map((el) => el.value);
      platformInputs.forEach((el) => { el.checked = el.value === 'direct'; });
    } else if (!auditOnly && savedPlatforms) {
      platformInputs.forEach((el) => { el.checked = savedPlatforms.includes(el.value); });
      savedPlatforms = null;
    }
    platformInputs.forEach((el) => {
      el.disabled = auditOnly && el.value !== 'direct';
      el.closest('.calc-chip').classList.toggle('is-disabled', el.disabled);
    });
    if (auditOnly) platformInputs.find((el) => el.value === 'direct').checked = true;

    const selected = platformInputs.filter((el) => el.checked).map((el) => el.value);
    const withSetup = service === 'setup' || service === 'both';
    const withManage = service === 'manage' || service === 'both';

    calc.querySelector('[data-show="direct"]').hidden = auditOnly || !selected.includes('direct');
    if (!selected.includes('direct')) auditEl.checked = false;
    calc.querySelector('.calc__budgets').hidden = !withManage || !selected.length;

    const lines = [];
    const first = { rub: 0, usd: 0 };
    const monthly = { rub: 0, usd: 0 };
    let negotiable = false;
    const summary = [];

    calc.querySelectorAll('.calc__range').forEach((range) => {
      const input = range.querySelector('input');
      const id = range.dataset.platform;
      const { currency } = PLATFORMS[id];
      range.hidden = !selected.includes(id);
      const fill = ((input.value - input.min) / (input.max - input.min)) * 100;
      input.style.setProperty('--fill', `${fill}%`);
      range.querySelector('output').textContent = budgetLabel(Number(input.value), Number(input.max), currency);
    });

    if (auditOnly) {
      lines.push(['Аудит текущих кампаний Директа', money(AUDIT_PRICE, 'rub')]);
      first.rub += AUDIT_PRICE;
      summary.push('аудит рекламных кампаний Яндекс Директ');
    }

    (auditOnly ? [] : selected).forEach((id) => {
      const platform = PLATFORMS[id];
      const { currency } = platform;
      const input = calc.querySelector(`.calc__range[data-platform="${id}"] input`);
      const budget = Number(input.value);
      const budgetText = budgetLabel(budget, Number(input.max), currency);
      const parts = [];

      if (withSetup) {
        lines.push([`${platform.name}: настройка`, money(platform.setup, currency)]);
        first[currency] += platform.setup;
        parts.push('настройка');
      }
      if (withManage) {
        const fee = manageFee(budget, currency);
        if (fee === null) {
          negotiable = true;
          lines.push([`${platform.name}: ведение (бюджет ${budgetText})`, 'договорная']);
        } else {
          lines.push([`${platform.name}: ведение (бюджет ${budgetText})`, `${money(fee, currency)} / мес`]);
          first[currency] += fee;
          monthly[currency] += fee;
        }
        parts.push(`ведение, бюджет ${budgetText}/мес`);
      }
      summary.push(`${platform.name} — ${parts.join(' + ')}`);
    });

    if (!auditOnly && auditEl.checked) {
      lines.push(['Аудит текущих кампаний Директа', money(AUDIT_PRICE, 'rub')]);
      first.rub += AUDIT_PRICE;
      summary.push('аудит Директа');
    }

    linesEl.innerHTML = '';
    if (!selected.length) {
      const li = document.createElement('li');
      li.className = 'calc__empty';
      li.textContent = 'Выберите хотя бы одну площадку';
      linesEl.append(li);
    }
    lines.forEach(([label, value]) => {
      const li = document.createElement('li');
      const span = document.createElement('span');
      const b = document.createElement('b');
      span.textContent = label;
      b.textContent = value;
      li.append(span, b);
      linesEl.append(li);
    });

    const totalText = sumText(first, negotiable);
    totalEl.textContent = totalText;
    totalLabelEl.textContent = withManage ? 'Первый месяц' : 'Итого';

    const monthlyText = sumText(monthly, negotiable);
    monthlyEl.innerHTML = '';
    if (withManage && selected.length) {
      monthlyEl.append('Дальше — ');
      const b = document.createElement('b');
      b.textContent = monthlyText;
      monthlyEl.append(b, ' в месяц за ведение');
    }

    const message = selected.length
      ? `Здравствуйте! Мой расчёт с сайта: ${summary.join('; ')}. ${withManage ? 'Первый месяц' : 'Итого'}: ${totalText}.`
      : 'Здравствуйте! Хочу обсудить рекламу.';
    ctaEl.href = `https://t.me/andrusha_pv?text=${encodeURIComponent(message)}`;
  };

  calc.addEventListener('input', update);
  calc.addEventListener('change', update);
  update();
}

// Voice message (Telegram-style player)
const voice = document.getElementById('voice');

if (voice) {
  const audio = voice.querySelector('audio');
  const playBtn = voice.querySelector('.voice__play');
  const wave = voice.querySelector('.voice__wave');
  const timeEl = voice.querySelector('.voice__time');
  const speedBtn = voice.querySelector('.voice__speed');
  const BARS = 42;
  let seed = 7;
  const rand = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let i = 0; i < BARS; i += 1) {
    const bar = document.createElement('i');
    const h = 18 + Math.round(rand() * 70 * (0.55 + 0.45 * Math.sin((i / BARS) * Math.PI)));
    bar.style.setProperty('--h', `${Math.min(h, 100)}%`);
    wave.append(bar);
  }
  const bars = [...wave.children];
  const fmt = (sec) => {
    const s = Math.max(0, Math.round(sec || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const paint = () => {
    const p = audio.duration ? audio.currentTime / audio.duration : 0;
    const n = Math.round(p * BARS);
    bars.forEach((bar, i) => bar.classList.toggle('is-played', i < n));
    timeEl.textContent = voice.classList.contains('is-started') ? fmt(audio.currentTime) : fmt(audio.duration);
  };

  audio.addEventListener('loadedmetadata', () => { voice.hidden = false; paint(); });
  audio.addEventListener('error', () => { voice.hidden = true; });
  audio.addEventListener('timeupdate', paint);
  audio.addEventListener('play', () => voice.classList.add('is-playing', 'is-started'));
  audio.addEventListener('pause', () => voice.classList.remove('is-playing'));
  audio.addEventListener('ended', () => { audio.currentTime = 0; paint(); });

  playBtn.addEventListener('click', () => {
    if (audio.paused) {
      if (!voice.classList.contains('is-started')) {
        try { if (window.ym) window.ym(113559406, 'reachGoal', 'voice_play'); } catch (e) { /* noop */ }
      }
      audio.play();
    } else {
      audio.pause();
    }
  });

  wave.addEventListener('click', (event) => {
    if (!audio.duration) return;
    const rect = wave.getBoundingClientRect();
    audio.currentTime = ((event.clientX - rect.left) / rect.width) * audio.duration;
    voice.classList.add('is-started');
    if (audio.paused) audio.play();
  });

  const speeds = [1, 1.5, 2];
  speedBtn.addEventListener('click', () => {
    const next = speeds[(speeds.indexOf(audio.playbackRate) + 1) % speeds.length];
    audio.playbackRate = next;
    speedBtn.textContent = `${next}x`;
  });
}

// Case videos: play only while visible, show placeholder if a file is missing
document.querySelectorAll('.case-media__video').forEach((video) => {
  const screen = video.closest('.case-media__screen');
  const empty = () => screen.classList.add('is-empty');
  video.addEventListener('error', empty);
  const source = video.querySelector('source');
  if (source) source.addEventListener('error', empty);
  const tryPlay = () => {
    if (video.preload === 'none') { video.preload = 'auto'; video.load(); }
    const p = video.play();
    if (p && p.catch) p.catch(() => { if (video.networkState === 3 || video.error) empty(); });
  };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) tryPlay(); else video.pause();
      });
    }, { threshold: 0.25 }).observe(video);
  } else {
    tryPlay();
  }
});

// Current year
document.getElementById('year').textContent = new Date().getFullYear();
