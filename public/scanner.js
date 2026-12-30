// Only process KIBAR ticket codes. Never navigate to a scanned URL.
export function scanTicket(button, video, search, feedback) {
  let stream,
    stopped = false;
  const stop = () => {
    stopped = true;
    stream?.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
    video.hidden = true;
    button.textContent = 'Pindai tiket QR';
    button.onclick = start;
    document.removeEventListener('visibilitychange', stop);
  };
  async function start() {
    stopped = false;
    button.onclick = stop;
    button.textContent = 'Tutup kamera';
    feedback.textContent = '';
    document.addEventListener('visibilitychange', stop);
    try {
      const detector = new BarcodeDetector({ formats: ['qr_code'] });
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      if (stopped || !button.isConnected) return stop();
      video.srcObject = stream;
      video.hidden = false;
      await video.play();
      while (!stopped && button.isConnected) {
        const codes = await detector.detect(video);
        for (const { rawValue } of codes) {
          const prefix = location.origin + '/insights.html#arrival=';
          if (!rawValue.startsWith(prefix)) continue;
          const code = rawValue.slice(prefix.length);
          if (!/^[A-F0-9]{12}$/.test(code)) continue;
          search.value = code;
          search.dispatchEvent(new Event('input', { bubbles: true }));
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 220));
      }
    } catch {
      if (!stopped) feedback.textContent = 'Kamera tidak tersedia. Masukkan kode tiket.';
    } finally {
      stop();
    }
  }
  button.hidden = !window.BarcodeDetector || !navigator.mediaDevices?.getUserMedia;
  button.onclick = start;
  return stop;
}
