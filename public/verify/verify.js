/* SAAKSHI static verify page.
 *
 * Runs entirely in the browser with no network. All crypto is in verify-lib.js,
 * which is a bundled copy of the same verifier the app uses, so there is no
 * second implementation to drift.
 */

(function () {
  var fileInput = document.getElementById('capsule-file');
  var dropZone = document.getElementById('drop-zone');
  var resultBox = document.getElementById('result');
  var resultHead = document.getElementById('result-head');
  var artifactBody = document.getElementById('artifact-body');
  var summaryBox = document.getElementById('summary');
  var tamperBtn = document.getElementById('tamper-btn');

  var lastFile = null;
  var lastResult = null;

  function text(tag, className, value) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    el.textContent = value;
    return el;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function statusPill(ok) {
    var pill = text('div', ok ? 'pill pill-ok' : 'pill pill-bad', ok ? 'VERIFIED' : 'HASH MISMATCH');
    return pill;
  }

  function render(result) {
    lastResult = result;
    // Only the head is cleared. Wiping the whole card would remove the tamper
    // button that lives below it.
    clear(resultHead);
    resultBox.hidden = false;
    resultHead.appendChild(statusPill(result.valid));

    if (result.errors.length > 0) {
      var list = document.createElement('ul');
      list.className = 'errors';
      result.errors.forEach(function (e) {
        var li = document.createElement('li');
        li.textContent = e;
        list.appendChild(li);
      });
      resultHead.appendChild(list);
    }

    if (result.warnings.length > 0) {
      var warns = document.createElement('ul');
      warns.className = 'warnings';
      result.warnings.forEach(function (w) {
        var li = document.createElement('li');
        li.textContent = w;
        warns.appendChild(li);
      });
      resultHead.appendChild(warns);
    }

    clear(summaryBox);
    var d = result.details || {};
    var rows = [
      ['Capsule id', d.capsuleId || '—'],
      ['Created', d.createdAt || '—'],
      ['Artifacts', String(d.artifactCount == null ? '—' : d.artifactCount)],
      ['Chain root', d.chainRoot || '—'],
    ];
    rows.forEach(function (pair) {
      var row = document.createElement('div');
      row.className = 'summary-row';
      row.appendChild(text('span', 'summary-key', pair[0]));
      row.appendChild(text('span', 'summary-val', pair[1]));
      summaryBox.appendChild(row);
    });
  }

  async function verifyFile(file) {
    if (!window.SaakshiVerify) {
      resultBox.hidden = false;
      clear(resultBox);
      resultBox.appendChild(
        text('div', 'pill pill-bad', 'Verifier not loaded — run npm run build:verify')
      );
      return;
    }
    lastFile = file;
    var result = await window.SaakshiVerify.verifyCapsule(file);
    render(result);
    tamperBtn.disabled = false;
  }

  fileInput.addEventListener('change', function () {
    if (fileInput.files && fileInput.files[0]) verifyFile(fileInput.files[0]);
  });

  ['dragenter', 'dragover'].forEach(function (evt) {
    dropZone.addEventListener(evt, function (e) {
      e.preventDefault();
      dropZone.classList.add('dragging');
    });
  });

  ['dragleave', 'drop'].forEach(function (evt) {
    dropZone.addEventListener(evt, function (e) {
      e.preventDefault();
      dropZone.classList.remove('dragging');
    });
  });

  dropZone.addEventListener('drop', function (e) {
    var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) verifyFile(file);
  });

  // Tamper demo: rebuild the zip in memory with one artifact byte flipped and
  // re-verify. Runs on a copy, so the user's real file is never modified.
  tamperBtn.addEventListener('click', async function () {
    if (!lastFile) return;
    try {
      var JSZip = window.SaakshiVerify.__JSZip;
      if (!JSZip) {
        alert('Tamper demo needs the bundled JSZip export.');
        return;
      }
      var zip = await JSZip.loadAsync(lastFile);
      var manifestFile = zip.file('manifest.json');
      if (!manifestFile) return;
      var manifest = JSON.parse(await manifestFile.async('text'));
      var target = manifest.artifacts[0];
      if (!target) return;

      var path = 'artifacts/' + target.filename;
      var original = await zip.file(path).async('uint8array');
      var flipped = new Uint8Array(original);
      flipped[0] = flipped[0] ^ 0x01; // flip one bit
      zip.file(path, flipped);

      var tamperedBlob = await zip.generateAsync({ type: 'blob' });
      var result = await window.SaakshiVerify.verifyCapsule(tamperedBlob);
      render(result);

      var note = document.createElement('p');
      note.className = 'note';
      note.textContent =
        'Tamper demo: one bit was flipped in ' + target.filename + ' in memory only. Your file was not changed.';
      resultHead.appendChild(note);
    } catch (err) {
      alert('Tamper demo failed: ' + err.message);
    }
  });
})();