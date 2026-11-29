/* ==========================================================================
   particles.js — the drifting dot field that Home always had, now shared.

   Same behaviour as the original Home implementation: 110 small dots drift
   slowly, react gently to the pointer, and are re-drawn for the current mode
   (dark dots on a bright page, light dots on a dark page).

   The canvas is created here if the page does not already contain one, so the
   effect needs no markup beyond this script tag.

   To remove the effect everywhere: drop this file and the #particleCanvas rule
   in assets/css/global.css.
   ========================================================================== */
(function () {
  'use strict';

  if (window.__particleFieldStarted) return;
  window.__particleFieldStarted = true;

  var canvas = document.getElementById('particleCanvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'particleCanvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(canvas, document.body.firstChild);
  }

  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var particles = [];
  var mx = window.innerWidth / 2;
  var my = window.innerHeight / 2;

  window.addEventListener('mousemove', function (e) {
    mx = e.clientX;
    my = e.clientY;
  });

  function Particle() {
    this.reset();
  }

  Particle.prototype.reset = function () {
    this.x = Math.random() * canvas.width;
    this.y = Math.random() * canvas.height;
    this.size = Math.random() * 1.6 + 0.6;
    this.speedX = (Math.random() - 0.5) * 0.35;
    this.speedY = (Math.random() - 0.5) * 0.35;
  };

  Particle.prototype.update = function (mx, my) {
    this.x += this.speedX;
    this.y += this.speedY;

    if (this.x < 0 || this.x > canvas.width || this.y < 0 || this.y > canvas.height) {
      this.reset();
    }

    var dx = this.x - mx;
    var dy = this.y - my;
    var dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 120) {
      this.x += dx * 0.007;
      this.y += dy * 0.007;
    }
  };

  Particle.prototype.draw = function () {
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fillStyle = document.body.classList.contains('light')
      ? 'rgba(0,0,0,0.15)'
      : 'rgba(255,255,255,0.18)';
    ctx.fill();
  };

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  for (var i = 0; i < 110; i++) particles.push(new Particle());

  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (var j = 0; j < particles.length; j++) {
      particles[j].update(mx, my);
      particles[j].draw();
    }
    requestAnimationFrame(animate);
  }

  animate();
})();
