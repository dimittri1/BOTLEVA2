/**
 * BotLeva Chatbot Embed Helper
 * Auto-resizes chatbot iframes when minimized/expanded
 */
(function() {
  'use strict';
  
  window.addEventListener('message', function(event) {
    if (!event.data || event.data.type !== 'botleva-chatbot-resize') return;
    
    var iframes = document.querySelectorAll('iframe');
    for (var i = 0; i < iframes.length; i++) {
      var iframe = iframes[i];
      var src = iframe.getAttribute('src') || '';
      
      // Match botleva embed iframes
      if (src.indexOf('/embed/') === -1) continue;
      if (event.data.chatbotId && src.indexOf(event.data.chatbotId) === -1) continue;
      
      if (event.data.isExpanded) {
        iframe.style.width = (event.data.width || 500) + 'px';
        iframe.style.height = (event.data.height || 650) + 'px';
      } else {
        iframe.style.width = (event.data.width || 420) + 'px';
        iframe.style.height = (event.data.height || 120) + 'px';
      }
    }
  });
})();
