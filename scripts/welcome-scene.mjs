// Round-ended strokes fall individually, then the two outer groups move apart.
export function renderWelcomeScene() {
  const colors = { green: '#5abd96', blue: '#6aadd3' };
  const line = (path, color) => `<path d="${path}" fill="none" stroke="${colors[color]}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`;
  let index = 0;
  const piece = (name, delay, shape) => {
    const order = index++;
    const drift = (order % 3 - 1) * 24;
    const spin = (order % 2 ? 1 : -1) * 5;
    return `<g class="intro-piece" data-piece="${name}" style="--delay:${delay}ms;--drift:${drift}px;--spin:${spin}deg">${shape}</g>`;
  };

  const desk = [
    piece('desk-leg-left', 100, line('M525 610V810', 'green')),
    piece('desk-leg-right', 220, line('M770 610V810', 'green')),
    piece('desk-top-left', 660, line('M500 610H647', 'green')),
    piece('desk-top-right', 820, line('M647 610H795', 'green')),
    piece('laptop-base', 1080, line('M590 590H723', 'blue')),
    piece('laptop-screen-lower', 1450, line('M569 521L590 590', 'blue')),
    piece('laptop-screen-upper', 1800, line('M548 452L569 521', 'blue'))
  ].join('');

  const person = [
    piece('chair-leg-front', 90, line('M902 652L869 810', 'green')),
    piece('chair-leg-back', 190, line('M1060 652L1076 810', 'green')),
    piece('chair-seat', 480, line('M885 652H1060', 'green')),
    piece('chair-back', 780, line('M1060 652L1084 489', 'green')),
    piece('person-foot', 420, line('M829 810H769', 'blue')),
    piece('person-lower-leg', 650, line('M829 630V810', 'blue')),
    piece('person-thigh', 900, line('M974 610H849Q829 610 829 630', 'blue')),
    piece('person-body-lower', 1200, line('M994 521V590Q994 610 974 610', 'blue')),
    piece('person-body-upper', 1440, line('M994 435V521', 'blue')),
    piece('person-far-arm', 1620, line('M994 435L927 548H776', 'green')),
    piece('person-near-arm', 1760, line('M994 480L941 576H795', 'blue')),
    piece('person-head', 2280, `<circle cx="991" cy="362" r="48" fill="none" stroke="${colors.green}" stroke-width="9"/>`)
  ].join('');

  return `<svg class="intro-scene" id="introScene" data-design="minimal-line-a" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" aria-hidden="true" focusable="false"><g class="intro-left"><g transform="translate(0 -80)">${desk}</g></g><g class="intro-right"><g transform="translate(0 -80)">${person}</g></g></svg>`;
}
