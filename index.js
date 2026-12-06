(function(){
  var header = document.getElementById('siteHeader');
  var toggle = document.getElementById('menuToggle');
  var panel = document.getElementById('mobilePanel');

  function onScroll(){
    if(!header) return;
    if(window.scrollY > 10){ header.classList.add('scrolled'); }
    else { header.classList.remove('scrolled'); }
  }
  onScroll();
  window.addEventListener('scroll', onScroll, {passive:true});

  if(toggle && panel){
    toggle.addEventListener('click', function(){
      var open = panel.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    });
    panel.querySelectorAll('a').forEach(function(link){
      link.addEventListener('click', function(){
        panel.classList.remove('open');
        toggle.setAttribute('aria-expanded','false');
        toggle.setAttribute('aria-label','Abrir menu');
      });
    });
  }

  var carousel = document.getElementById('portfolioCarousel');
  var prev = document.getElementById('prevWork');
  var next = document.getElementById('nextWork');
  function scrollCarousel(dir){
    if(!carousel) return;
    var card = carousel.querySelector('.work');
    var amount = card ? card.getBoundingClientRect().width + 16 : carousel.clientWidth * 0.8;
    carousel.scrollBy({left: dir * amount, behavior: 'smooth'});
  }
  if(prev) prev.addEventListener('click', function(){ scrollCarousel(-1); });
  if(next) next.addEventListener('click', function(){ scrollCarousel(1); });

  var lastFocus = null;
  function openModal(id){
    var modal = document.getElementById(id);
    if(!modal) return;
    lastFocus = document.activeElement;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden','false');
    document.body.classList.add('modal-open');
    var closeBtn = modal.querySelector('.modal-close');
    if(closeBtn) closeBtn.focus();
  }
  function closeModal(modal){
    if(!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden','true');
    if(!document.querySelector('.modal.is-open')){
      document.body.classList.remove('modal-open');
    }
    if(lastFocus && typeof lastFocus.focus === 'function'){ lastFocus.focus(); }
  }
  document.querySelectorAll('[data-modal-open]').forEach(function(btn){
    btn.addEventListener('click', function(){
      openModal(btn.getAttribute('data-modal-open'));
    });
  });
  document.querySelectorAll('[data-modal-close]').forEach(function(el){
    el.addEventListener('click', function(){
      closeModal(el.closest('.modal'));
    });
  });
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape' || e.key === 'Esc'){
      document.querySelectorAll('.modal.is-open').forEach(function(m){ closeModal(m); });
    }
  });

  function cleanText(value, maxLength){
    return String(value || '')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
      .replace(/\r\n?/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, maxLength);
  }

  var customForm = document.getElementById('customPackageForm');
  if(customForm){
    var formStartedAt = Date.now();
    customForm.addEventListener('submit', function(e){
      e.preventDefault();
      var honeyEl = customForm.querySelector('[name="website"]');
      if(honeyEl && honeyEl.value){ return; }
      if(Date.now() - formStartedAt < 1200){ return; }

      var nameEl = document.getElementById('customName');
      var needEl = document.getElementById('customNeed');
      var name = cleanText(nameEl ? nameEl.value : '', 80).replace(/\n+/g, ' ');
      var need = cleanText(needEl ? needEl.value : '', 800);
      if(nameEl) nameEl.value = name;
      if(needEl) needEl.value = need;
      var message = 'Olá, quero um pacote personalizado com a Vian.';
      if(name){ message += '\nNome: ' + name; }
      if(need){ message += '\nO que preciso: ' + need; }
      var url = 'https://wa.me/5562993075352?text=' + encodeURIComponent(message);
      window.open(url, '_blank', 'noopener,noreferrer');
    });
  }

  var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var instagramSection = document.getElementById('instagram');
  if(instagramSection && !prefersReduced){
    var igx = 50, igy = 50, itx = 50, ity = 50;
    var iglowRect = instagramSection.getBoundingClientRect();
    var igpx = iglowRect.width / 2, igpy = iglowRect.height / 2;
    var itpx = igpx, itpy = igpy, iglowFrame = null;
    function updateInstagramGlow(){
      igx += (itx - igx) * 0.12;
      igy += (ity - igy) * 0.12;
      igpx += (itpx - igpx) * 0.12;
      igpy += (itpy - igpy) * 0.12;
      instagramSection.style.setProperty('--mouse-x', igx.toFixed(2) + '%');
      instagramSection.style.setProperty('--mouse-y', igy.toFixed(2) + '%');
      instagramSection.style.setProperty('--mouse-px', igpx.toFixed(1) + 'px');
      instagramSection.style.setProperty('--mouse-py', igpy.toFixed(1) + 'px');
      if(Math.abs(itx - igx) > 0.05 || Math.abs(ity - igy) > 0.05 || Math.abs(itpx - igpx) > 0.5 || Math.abs(itpy - igpy) > 0.5){ iglowFrame = requestAnimationFrame(updateInstagramGlow); }
      else { iglowFrame = null; }
    }
    instagramSection.addEventListener('mousemove', function(e){
      var r = instagramSection.getBoundingClientRect();
      itpx = e.clientX - r.left;
      itpy = e.clientY - r.top;
      itx = (itpx / r.width) * 100;
      ity = (itpy / r.height) * 100;
      if(!iglowFrame){ iglowFrame = requestAnimationFrame(updateInstagramGlow); }
    });
    instagramSection.addEventListener('mouseleave', function(){
      var r = instagramSection.getBoundingClientRect();
      itx = 50; ity = 50; itpx = r.width / 2; itpy = r.height / 2;
      if(!iglowFrame){ iglowFrame = requestAnimationFrame(updateInstagramGlow); }
    });
  }

  var items = document.querySelectorAll('.reveal,.section-rule');
  if(prefersReduced || !('IntersectionObserver' in window)){
    items.forEach(function(el){ el.classList.add('in-view'); });
  } else {
    var observer = new IntersectionObserver(function(entries, obs){
      entries.forEach(function(entry){
        if(entry.isIntersecting){
          entry.target.classList.add('in-view');
          obs.unobserve(entry.target);
        }
      });
    }, {threshold: 0.15});
    items.forEach(function(el){ observer.observe(el); });
  }
})();
