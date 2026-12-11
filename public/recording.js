// Audio stays in this tab until the visitor downloads it or uses the share sheet.
const get = id => document.getElementById(id);
const record = get('record');
const stop = get('stop');
const preview = get('voice-preview');
const player = get('playback');
let file;
let recorder;
let timer;
let request = 0;

function finish() {
  clearInterval(timer);
  if (recorder?.state === 'recording') recorder.stop();
  recorder?.stream.getTracks().forEach(track => track.stop());
}

function clearRecording() {
  request++;
  finish();
  recorder = null;
  file = null;
  player.pause();
  if (player.src) URL.revokeObjectURL(player.src);
  player.removeAttribute('src');
  get('download').removeAttribute('href');
  preview.hidden = stop.hidden = get('share-error').hidden = true;
  record.hidden = record.disabled = false;
}

function previewAudio(blob) {
  const extension = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
  file = new File([blob], 'suara-kibar.' + extension, { type: blob.type.split(';')[0] });
  player.src = URL.createObjectURL(file);
  get('download').href = player.src;
  get('download').download = file.name;
  get('share').hidden = !navigator.canShare?.({ files: [file] });
  preview.hidden = false;
  stop.hidden = true;
  player.focus({ preventScroll: true });
}

async function startRecording() {
  const id = ++request;
  record.disabled = true;
  get('mic-error').hidden = true;
  let stream;
  function failed() {
    if (id !== request) return;
    stream?.getTracks().forEach(track => track.stop());
    clearRecording();
    get('mic-error').hidden = false;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (id !== request) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    const chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onerror = failed;
    recorder.onstop = () => {
      if (id !== request) return;
      finish();
      if (!chunks.length) return failed();
      previewAudio(new Blob(chunks, { type: chunks[0].type || recorder.mimeType }));
    };
    recorder.start();
    record.hidden = true;
    stop.hidden = false;
    stop.focus({ preventScroll: true });
    get('duration').textContent = '0:00';
    const started = performance.now();
    timer = setInterval(() => {
      const seconds = Math.floor((performance.now() - started) / 1000);
      if (seconds >= 60) return finish();
      get('duration').textContent = '0:' + String(seconds).padStart(2, '0');
    }, 250);
  } catch { failed(); }
}

if (window.MediaRecorder && navigator.mediaDevices?.getUserMedia) {
  get('recorder').hidden = false;
  record.onclick = startRecording;
  stop.onclick = finish;
  get('delete').onclick = () => { clearRecording(); record.focus({ preventScroll: true }); };
  get('share').onclick = async () => {
    try { await navigator.share({ files: [file] }); }
    catch (error) { get('share-error').hidden = error.name === 'AbortError'; }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); });
  window.addEventListener('pagehide', clearRecording);
}
