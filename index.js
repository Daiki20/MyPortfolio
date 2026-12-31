// Smooth inertial scrolling (Lenis)
let lenis = null;
const HEADER_OFFSET = -72;
if (window.Lenis && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  lenis = new window.Lenis({
    duration: 1.2,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    wheelMultiplier: 0.9,
  });
  const raf = (time) => { lenis.raf(time); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
}
const smoothTo = (target) => {
  if (lenis) lenis.scrollTo(target, { offset: target === 0 ? 0 : HEADER_OFFSET });
  else if (target === 0) window.scrollTo({ top: 0, behavior: 'smooth' });
  else target.scrollIntoView({ behavior: 'smooth', block: 'start' });
};
document.querySelectorAll('a[href^="#"]:not([data-lead]):not([data-cert])').forEach((link) => {
  link.addEventListener('click', (event) => {
    const id = link.getAttribute('href');
    if (id === '#' ) return;
    if (id === '#top') { event.preventDefault(); smoothTo(0); return; }
    const target = document.querySelector(id);
    if (target) { event.preventDefault(); smoothTo(target); }
  });
});

// Mobile menu
const burger = document.getElementById('burger');
const nav = document.getElementById('nav');

const header = document.getElementById('header');

burger.addEventListener('click', () => {
  const open = nav.classList.toggle('is-open');
  burger.setAttribute('aria-expanded', String(open));
  header.classList.toggle('menu-open', open);
});

// Header background after scroll
const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 20);
onScroll();
window.addEventListener('scroll', onScroll, { passive: true });

nav.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    nav.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    header.classList.remove('menu-open');
  });
});

// Reveal on scroll
const revealItems = document.querySelectorAll('.reveal');

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        setTimeout(() => entry.target.classList.add('is-done'), 1300);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealItems.forEach((el) => observer.observe(el));
} else {
  revealItems.forEach((el) => el.classList.add('is-visible'));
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
  const screen = video.closest('.case__screen');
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

// Lead forms
const LEAD_ENDPOINT = 'https://functions.yandexcloud.net/d4e72hoclu2lq43ql28v'; // функция в Яндекс Облаке
const goal = (name) => { try { if (window.ym) window.ym(113559406, 'reachGoal', name); } catch (e) { /* noop */ } };
const leadSections = [...document.querySelectorAll('section.lead')];

// Buttons "Обсудить": scroll to the nearest form below
document.querySelectorAll('[data-lead]').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (!leadSections.length) return;
    event.preventDefault();
    const fromY = link.getBoundingClientRect().top + window.scrollY;
    const byHref = leadSections.find((sec) => `#${sec.id}` === link.getAttribute('href'));
    const target = byHref || leadSections.find((sec) => sec.offsetTop > fromY + 40) || leadSections[leadSections.length - 1];
    smoothTo(target);
    const box = target.querySelector('.lead-form');
    box.classList.remove('is-flash'); void box.offsetWidth; box.classList.add('is-flash');
    if (typeof nav !== 'undefined' && nav) { nav.classList.remove('is-open'); burger.setAttribute('aria-expanded', 'false'); header.classList.remove('menu-open'); }
  });
});

const formatPhone = (value) => {
  let d = value.replace(/\D/g, '');
  if (!d) return '';
  if (d[0] === '8') d = `7${d.slice(1)}`;
  if (d[0] !== '7') return `+${d.slice(0, 15)}`;
  d = d.slice(0, 11);
  let out = '+7';
  if (d.length > 1) out += ` (${d.slice(1, 4)}`;
  if (d.length >= 4) out += ')';
  if (d.length > 4) out += ` ${d.slice(4, 7)}`;
  if (d.length > 7) out += `-${d.slice(7, 9)}`;
  if (d.length > 9) out += `-${d.slice(9, 11)}`;
  return out;
};

document.querySelectorAll('.lead-form').forEach((form) => {
  const phone = form.querySelector('[name="phone"]');
  const error = form.querySelector('.lf-error');

  phone.addEventListener('input', () => { phone.value = formatPhone(phone.value); });
  form.addEventListener('input', () => {
    form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
    error.hidden = true;
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const problems = [];
    const mark = (selector) => form.querySelector(selector).closest('.lf-field, .lf-consent').classList.add('is-invalid');
    if (!String(data.get('name') || '').trim()) { problems.push('имя'); mark('[name="name"]'); }
    if (String(data.get('phone') || '').replace(/\D/g, '').length < 10) { problems.push('телефон'); mark('[name="phone"]'); }
    if (!data.get('budget')) { problems.push('бюджет'); mark('[name="budget"]'); }
    if (!data.get('messenger')) { problems.push('где вам написать'); mark('[name="messenger"]'); }
    if (!data.get('consent')) { problems.push('согласие на обработку данных'); mark('[name="consent"]'); }
    if (problems.length) {
      error.textContent = `Заполните: ${problems.join(', ')}.`;
      error.hidden = false;
      return;
    }

    const submit = form.querySelector('.lead-form__submit');
    const done = () => {
      goal('lead_form');
      form.querySelector('[data-out="messenger"]').textContent = data.get('messenger');
      form.querySelector('.lead-form__fields').hidden = true;
      form.querySelector('.lead-form__success').hidden = false;
    };
    if (!LEAD_ENDPOINT) { done(); return; }

    submit.disabled = true;
    submit.classList.add('is-loading');
    fetch(LEAD_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: String(data.get('name')).trim(),
        phone: String(data.get('phone')).trim(),
        budget: data.get('budget'),
        messenger: data.get('messenger'),
        form: form.closest('section.lead') ? form.closest('section.lead').id : '',
        website: data.get('website') || '',
      }),
    })
      .then((res) => res.json().catch(() => ({})).then((out) => {
        if (!res.ok || !out.ok) throw new Error('send');
        done();
      }))
      .catch(() => {
        error.textContent = 'Не удалось отправить заявку. Проверьте интернет и попробуйте ещё раз.';
        error.hidden = false;
      })
      .finally(() => {
        submit.disabled = false;
        submit.classList.remove('is-loading');
      });
  });
});

// FAQ: one open answer at a time
const faqItems = [...document.querySelectorAll('.faq__item')];
faqItems.forEach((item) => {
  item.addEventListener('toggle', () => {
    if (item.open) faqItems.forEach((other) => { if (other !== item) other.open = false; });
  });
});

// Certificate viewer
const certModal = document.getElementById('cert');
if (certModal) {
  const close = () => { certModal.hidden = true; document.body.style.overflow = ''; if (lenis) lenis.start(); };
  document.querySelectorAll('[data-cert]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      certModal.hidden = false;
      document.body.style.overflow = 'hidden';
      if (lenis) lenis.stop();
    });
  });
  certModal.addEventListener('click', (event) => { if (event.target === certModal || event.target.closest('.cert-modal__close')) close(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !certModal.hidden) close(); });
}

// Current year
document.getElementById('year').textContent = new Date().getFullYear();
