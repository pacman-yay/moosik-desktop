import ytSearch from 'yt-search';

async function test() {
  const r = await ytSearch('lofi chill mix playlist');
  console.log('Playlists count:', r.playlists ? r.playlists.length : 'undefined');
  if (r.playlists && r.playlists.length > 0) {
    console.log(r.playlists[0]);
  } else {
    console.log('r keys:', Object.keys(r));
    console.log('r.lists count:', r.lists ? r.lists.length : 'undefined');
    if (r.lists && r.lists.length > 0) console.log(r.lists[0]);
  }
}

test();
