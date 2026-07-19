import { searchYoutubePlaylists, getAlbumTracks } from './electron/youtube-api.js'; 
async function test() { 
  const p = await searchYoutubePlaylists('Engeyum Kaadhal album'); 
  const res = await getAlbumTracks(p[0].id); 
  console.log(JSON.stringify(res.tracks[0], null, 2)); 
} 
test();
