import { searchYoutubeSongs, searchYoutubePlaylists } from './electron/youtube-api.js';

async function run() {
  console.log("Testing searchYoutubeSongs...");
  const songs = await searchYoutubeSongs("A.R. Rahman Hits");
  console.log(`Found ${songs.length} songs`);
  if (songs.length > 0) {
    console.log("Sample song cover:", songs[0].cover);
    const brokenCovers = songs.filter(s => !s.cover || s.cover === 'undefined' || s.cover.includes('undefined'));
    if (brokenCovers.length > 0) {
      console.log("Found broken covers:", brokenCovers);
    }
  }

  console.log("\nTesting searchYoutubePlaylists...");
  const playlists = await searchYoutubePlaylists("A.R. Rahman mix playlist");
  console.log(`Found ${playlists.length} playlists`);
  if (playlists.length > 0) {
    console.log("Sample playlist:", playlists[0]);
  } else {
    console.log("NO PLAYLISTS FOUND!");
  }
}

run();
