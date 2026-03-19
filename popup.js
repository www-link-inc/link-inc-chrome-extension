document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('influencer-id');
  const saveBtn = document.getElementById('save-btn');
  const status = document.getElementById('status');

  chrome.storage.local.get('linkinc_influencer_id', (result) => {
    if (result.linkinc_influencer_id) {
      input.value = result.linkinc_influencer_id;
    }
  });

  saveBtn.addEventListener('click', () => {
    const value = input.value.trim();
    chrome.storage.local.set({ linkinc_influencer_id: value }, () => {
      status.textContent = value ? 'Saved ✓' : 'Cleared ✓';
      setTimeout(() => { status.textContent = ''; }, 2000);
    });
  });
});
