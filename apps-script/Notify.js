// Email to the couple after each answer, when «Email для сповіщень» is set.

function notify_(guest, a, isUpdate) {
  var email = readSettings_().notifyEmail;
  if (!email) return;
  var subject = 'Відповідь на запрошення: ' + guest.name + ' — ' + (a.attending === 'yes' ? 'будуть' : 'не зможуть') +
    (isUpdate ? ' (змінено)' : '');
  var lines = [];
  function add(label, value) {
    if (value !== '' && value != null) lines.push(label + ': ' + value);
  }
  add('Хто прийде', a.who.join(', '));
  add("Ім'я супутника", a.plusOneName);
  add('Діти', a.kidsCount == null ? '' : a.kidsCount);
  add('Трансфер', YES_NO_[a.transfer] || '');
  add('Напої', a.drinks.join(', '));
  add('Пісні', a.songs.filter(function (s) { return s; }).join('; '));
  try {
    MailApp.sendEmail(email, subject, lines.join('\n') || '(без деталей)');
  } catch (err) {
    console.error(err);
  }
}
