import { searchYoutubePlaylists, getAlbumTracks } from './electron/youtube-api.js';

async function test() {
  console.log("Fetching playlists...");
  const playlists = await searchYoutubePlaylists("A.R. Rahman full album");
  console.log("Found playlists:", playlists.length);
  if (playlists.length > 0) {
    console.log("First playlist ID:", playlists[0].id);
    console.log("Fetching album tracks with exact ID...");
    const album = await getAlbumTracks(playlists[0].id);
    console.log(`Tracks found (unprefixed): ${album.tracks.length}`);
    
    console.log("Fetching album tracks with VL prefix...");
    const album2 = await getAlbumTracks("VL" + playlists[0].id);
    console.log(`Tracks found (VL-prefixed): ${album2.tracks.length}`);
  }
}

test();
