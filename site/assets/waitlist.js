(function () {
  const form = document.getElementById('waitlist-form');
  if (!form) return;

  const emailInput = form.querySelector('input[name="email"]');
  const message = document.createElement('p');
  message.className = 'waitlist-message';
  message.setAttribute('aria-live', 'polite');
  form.appendChild(message);

  const setMessage = (text, isError) => {
    message.textContent = text;
    message.style.color = isError ? '#b00020' : '#0a7d35';
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!emailInput) return;

    const email = emailInput.value.trim();
    if (!email) {
      setMessage('Please enter your email.', true);
      return;
    }

    setMessage('Submitting…', false);

    try {
      const params = new URLSearchParams();
      params.append('email', email);
      const response = await fetch('/waitlist', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      if (!response.ok) {
        const payload = await response.text();
        throw new Error(payload || 'Unable to join the waitlist.');
      }

      form.reset();
      setMessage('Thanks! You\'re on the waitlist.', false);
    } catch (error) {
      setMessage(error.message || 'Unable to join the waitlist.', true);
    }
  });
})();
