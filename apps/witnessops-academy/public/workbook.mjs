const fields = [...document.querySelectorAll('textarea, input, select')];
document.querySelector('#save-copy').addEventListener('click', () => {
  const lines = fields.map((field, index) => {
    let label = [...field.labels || []].find(item => item.htmlFor === field.id)?.textContent.trim()
      || field.getAttribute('aria-label')?.trim() || field.placeholder?.trim() || `Field ${index + 1}`;
    let sibling = field.closest('.field')?.previousElementSibling;
    let caseHeading;
    while (sibling) {
      if (!caseHeading && sibling.matches('h3')) {
        if (!/^Case [A-D]$/.test(sibling.textContent.trim())) break;
        caseHeading = sibling.textContent.trim();
      }
      if (sibling.matches('.sec')) {
        const lesson = sibling.querySelector('.n')?.textContent.trim();
        if (caseHeading && /^Lesson [1-4]$/.test(lesson)) label = `${lesson} · ${caseHeading} · ${label}`;
        break;
      }
      sibling = sibling.previousElementSibling;
    }
    return `${label}:\n${field.value}`;
  });
  const text = `WitnessOps Academy workbook · Draft v0.2 · 2026-12-04\n\n${lines.join('\n\n')}\n`;
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'academy-workbook.txt';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
});
document.querySelector('#start-again').addEventListener('click', () => {
  if (confirm('Clear everything you wrote in this workbook?')) fields.forEach(field => { field.value = ''; });
});
