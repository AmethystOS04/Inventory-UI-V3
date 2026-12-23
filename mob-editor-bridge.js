(() => {
  if (!['localhost', '127.0.0.1', '::1'].includes(location.hostname)) return;
  const adminPanel = document.getElementById('inventoryAdminPanel');
  if (!adminPanel) return;
  const link = document.createElement('a');
  link.href = 'mob-editor.html';
  link.textContent = 'open world mob editor';
  link.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147482999;padding:9px 13px;border:1px solid #a718a6;border-radius:8px;background:#30133b;color:#f4eaff;font:13px system-ui,sans-serif;text-decoration:none';
  link.addEventListener('mouseenter', () => { link.style.borderColor = '#00d9f2'; });
  link.addEventListener('mouseleave', () => { link.style.borderColor = '#a718a6'; });
  document.body.append(link);
})();
