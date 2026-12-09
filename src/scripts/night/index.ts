// Night remaster: the Flight director's moving parts load only when a colourway of it is picked (not for
// today's Night). Day never runs them; they pause themselves while the page is in Day.
if (document.documentElement.dataset.night !== 'now') import('./b').then((m) => m.start());
