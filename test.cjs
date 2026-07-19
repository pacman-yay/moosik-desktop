const ytdl = require('youtube-dl-exec');
ytdl('https://www.youtube.com/watch?v=dQw4w9WgXcQ', {
  getUrl: true,
  format: 'bestaudio'
}).then(url => {
  console.log('SUCCESS:', url);
}).catch(err => {
  console.error('ERROR:', err);
});
