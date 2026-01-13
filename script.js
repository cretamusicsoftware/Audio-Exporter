const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");
const preview = document.getElementById("preview");
const exportBtn = document.getElementById("export");
const download = document.getElementById("download");

let audioBuffer = null;

// Click → browse
dropzone.onclick = () => fileInput.click();

// Drag handling
dropzone.ondragover = (e) => {
  e.preventDefault();
  dropzone.classList.add("drag");
};

dropzone.ondragleave = () => dropzone.classList.remove("drag");

dropzone.ondrop = (e) => {
  e.preventDefault();
  dropzone.classList.remove("drag");
  handleFile(e.dataTransfer.files[0]);
};

fileInput.onchange = () => handleFile(fileInput.files[0]);

async function handleFile(file) {
  if (!file || !file.type.startsWith("audio")) return;

  const arrayBuffer = await file.arrayBuffer();
  const ctx = new AudioContext();
  audioBuffer = await ctx.decodeAudioData(arrayBuffer);

  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
  exportBtn.disabled = false;
}

// Export WAV
exportBtn.onclick = async () => {
  const offline = new OfflineAudioContext(
    audioBuffer.numberOfChannels,
    audioBuffer.length,
    audioBuffer.sampleRate
  );

  const source = offline.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(offline.destination);
  source.start();

  const rendered = await offline.startRendering();
  const wav = bufferToWav(rendered);

  const blob = new Blob([wav], { type: "audio/wav" });
  download.href = URL.createObjectURL(blob);
  download.download = "export.wav";
  download.textContent = "Download WAV";
  download.hidden = false;
};

// WAV encoder
function bufferToWav(buffer) {
  const length = buffer.length * buffer.numberOfChannels * 2;
  const view = new DataView(new ArrayBuffer(44 + length));
  let offset = 0;

  const write = (s) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset++, s.charCodeAt(i));
  };

  write("RIFF");
  view.setUint32(offset, 36 + length, true);
  offset += 4;
  write("WAVEfmt ");
  view.setUint32(offset, 16, true);
  offset += 4;
  view.setUint16(offset, 1, true);
  offset += 2;
  view.setUint16(offset, buffer.numberOfChannels, true);
  offset += 2;
  view.setUint32(offset, buffer.sampleRate, true);
  offset += 4;
  view.setUint32(offset, buffer.sampleRate * 2 * buffer.numberOfChannels, true);
  offset += 4;
  view.setUint16(offset, buffer.numberOfChannels * 2, true);
  offset += 2;
  view.setUint16(offset, 16, true);
  offset += 2;
  write("data");
  view.setUint32(offset, length, true);
  offset += 4;

  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      let sample = buffer.getChannelData(ch)[i];
      sample = Math.max(-1, Math.min(1, sample));
      view.setInt16(offset, sample * 0x7fff, true);
      offset += 2;
    }
  }
  return view.buffer;
}
