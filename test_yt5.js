import { searchYoutubeSongs } from './electron/youtube-api.js'; 
async function test() { 
  const songs = await searchYoutubeSongs('Thamarai'); 
  console.log("Original Cover:");
  console.log(songs[0].cover);
} 
test();
