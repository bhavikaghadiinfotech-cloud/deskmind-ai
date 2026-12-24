(function () {
  'use strict';
  var script = document.currentScript;
  if (!script || !script.dataset.agent) return;
  var agent = script.dataset.agent;
  var origin = new URL(script.src).origin;
  var host = document.createElement('div');
  host.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:2147483000;';
  var shadow = host.attachShadow({ mode: 'closed' });
  var style = document.createElement('style');
  style.textContent = 'button{width:58px;height:58px;border:0;border-radius:50%;background:#635bff;color:white;box-shadow:0 5px 24px #30306035;cursor:pointer;display:flex;align-items:center;justify-content:center;margin-left:auto}button:focus-visible{outline:3px solid #b4b0ff;outline-offset:4px}iframe{display:none;width:380px;height:570px;max-height:calc(100dvh - 110px);max-width:calc(100vw - 32px);border:0;border-radius:18px;box-shadow:0 8px 60px #20203830;margin-bottom:12px;background:white}@media(max-width:480px){iframe{width:calc(100vw - 40px);height:calc(100dvh - 120px)}}';
  var button = document.createElement('button');
  button.setAttribute('aria-label', 'Open chat assistant');
  button.setAttribute('aria-expanded', 'false');
  button.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-2 2V11.5a9.5 9.5 0 0 1 19 0Z"/><path d="M7 10h10M7 14h6"/></svg>';
  var frame = document.createElement('iframe');
  frame.title = 'Customer support assistant';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  var open = false;
  button.addEventListener('click', function () {
    open = !open;
    if (!frame.src) frame.src = origin + '/widget?agent=' + encodeURIComponent(agent) + '&parent=' + encodeURIComponent(location.origin);
    frame.style.display = open ? 'block' : 'none';
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Close chat assistant' : 'Open chat assistant');
  });
  shadow.append(style, frame, button);
  document.body.append(host);
})();
