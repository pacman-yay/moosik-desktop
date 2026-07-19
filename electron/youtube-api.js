const YOUTUBE_API_KEY = "AIzaSyC9XL3ZjWddXya6ARLLpcQ3qvfPgpaXppg";
const BASE_URL = "https://music.youtube.com/youtubei/v1";

const getHeaders = () => ({
  "Content-Type": "application/json",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "X-Youtube-Client-Name": "67",
  "X-Youtube-Client-Version": "1.20240101.01.00"
});

const getContext = () => ({
  client: {
    clientName: "WEB_REMIX",
    clientVersion: "1.20240101.00.00"
  }
});

function findRenderers(obj, results = []) {
  if (typeof obj !== 'object' || obj === null) return results;
  if (obj.musicResponsiveListItemRenderer) {
    results.push(obj.musicResponsiveListItemRenderer);
  }
  for (const key of Object.keys(obj)) {
    if (typeof obj[key] === 'object') {
      findRenderers(obj[key], results);
    }
  }
  return results;
}

function extractSongFromRenderer(renderer) {
  if (!renderer) return null;
  const videoId = renderer.videoId || (renderer.playlistItemData && renderer.playlistItemData.videoId);
  if (!videoId) return null;

  let title = "Unknown Title";
  if (renderer.flexColumns && renderer.flexColumns[0] && renderer.flexColumns[0].musicResponsiveListItemFlexColumnRenderer && renderer.flexColumns[0].musicResponsiveListItemFlexColumnRenderer.text && renderer.flexColumns[0].musicResponsiveListItemFlexColumnRenderer.text.runs) {
     title = renderer.flexColumns[0].musicResponsiveListItemFlexColumnRenderer.text.runs.map(r => r.text).join("").trim();
  } else if (renderer.title && renderer.title.runs) {
     title = renderer.title.runs.map(r => r.text).join("").trim();
  }

  let artist = "Unknown Artist";
  let duration = "0:00";
  
  const flexColumn1 = (renderer.flexColumns && renderer.flexColumns[1] && renderer.flexColumns[1].musicResponsiveListItemFlexColumnRenderer && renderer.flexColumns[1].musicResponsiveListItemFlexColumnRenderer.text && renderer.flexColumns[1].musicResponsiveListItemFlexColumnRenderer.text.runs) || [];
  const bylineRuns = (renderer.longBylineText && renderer.longBylineText.runs) || [];
  
  const runsToParse = flexColumn1.length > 0 ? flexColumn1 : bylineRuns;
  
  runsToParse.forEach(run => {
    const pageType = run.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType;
    if (pageType === "MUSIC_PAGE_TYPE_ARTIST") {
      artist = run.text || artist;
    }
    if (!pageType && run.text && /^(\d+:)?\d+:\d{2}$/.test(run.text.trim())) {
      duration = run.text.trim();
    }
  });

  if (renderer.fixedColumns) {
    renderer.fixedColumns.forEach(col => {
      const runs = col.musicResponsiveListItemFixedColumnRenderer?.text?.runs;
      if (runs) {
        runs.forEach(run => {
          if (run.text && /^(\d+:)?\d+:\d{2}$/.test(run.text.trim())) {
            duration = run.text.trim();
          }
        });
      }
    });
  }

  if (artist === "Unknown Artist" && flexColumn1.length > 0) {
     const fullText = flexColumn1.map(r => r.text).join("");
     const parts = fullText.split(" • ");
     if (parts.length > 0) {
        artist = parts[0].trim();
     }
  }

  const thumbnails = renderer.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
  const rawUrl = thumbnails.sort((a,b) => (b.width*b.height) - (a.width*a.height))?.[0]?.url;
  
  let cover = rawUrl;
  if (rawUrl && (rawUrl.includes("googleusercontent.com") || rawUrl.includes("ggpht.com"))) {
     if (rawUrl.match(/=[ws]\d+[^=]*$/)) {
       cover = rawUrl.replace(/=[ws]\d+[^=]*$/, "=s1000-c-k-c0x00ffffff-no-rj");
     } else if (!rawUrl.includes('=s1000')) {
       cover = rawUrl + "=s1000-c-k-c0x00ffffff-no-rj";
     }
  }

  return {
    id: videoId,
    title,
    artist,
    cover: cover || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    duration
  };
}

async function searchYoutubeSongs(query) {
  try {
    const body = {
      context: getContext(),
      query,
      params: "EgWKAQIIAWoKEAoIExIEEAEQCQ%3D%3D"
    };
    
    const res = await fetch(`${BASE_URL}/search?key=${YOUTUBE_API_KEY}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(body)
    });
    
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const json = await res.json();
    
    const songs = [];
    const renderers = findRenderers(json);
    
    renderers.forEach(renderer => {
      const song = extractSongFromRenderer(renderer);
      if (song) songs.push(song);
    });
    
    return songs;
  } catch (err) {
    console.error("YTM Search Error:", err);
    return [];
  }
}

async function searchYoutubePlaylists(query) {
  try {
    const body = {
      context: getContext(),
      query
    };
    
    const res = await fetch(`${BASE_URL}/search?key=${YOUTUBE_API_KEY}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(body)
    });
    
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const json = await res.json();
    
    const playlists = [];
    const renderers = findRenderers(json);
    
    renderers.forEach(renderer => {
        const browseId = renderer.navigationEndpoint?.browseEndpoint?.browseId;
        const pageType = renderer.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType;
        
        if (!browseId) return;
        const isAlbumOrPlaylist = pageType === "MUSIC_PAGE_TYPE_ALBUM" || pageType === "MUSIC_PAGE_TYPE_PLAYLIST" || browseId.startsWith("VL") || browseId.startsWith("MPREb");
        if (!isAlbumOrPlaylist) return;
        
        let title = "Unknown Playlist";
        if (renderer.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs) {
           title = renderer.flexColumns[0].musicResponsiveListItemFlexColumnRenderer.text.runs.map(r => r.text).join("").trim();
        }
        
        let artist = "YouTube Music";
        let videoCount = 0;
        
        const flexColumn1 = renderer.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
        const fullText = flexColumn1.map(r => r.text).join("");
        const parts = fullText.split(" • ");
        if (parts.length > 0) {
           const type = parts[0].trim().toLowerCase();
           if ((type === 'album' || type === 'playlist' || type === 'ep' || type === 'single') && parts.length > 1) {
             artist = parts[1].trim();
           } else {
             artist = parts[0].trim();
           }
           const countStr = parts.find(p => p.includes("song") || p.includes("track") || p.includes("video"));
           if (countStr) videoCount = parseInt(countStr) || 0;
        }

        const thumbnails = renderer.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
        const rawUrl = thumbnails.sort((a,b) => (b.width*b.height) - (a.width*a.height))?.[0]?.url;
        let cover = rawUrl;
        if (rawUrl && (rawUrl.includes("googleusercontent.com") || rawUrl.includes("ggpht.com"))) {
           if (rawUrl.match(/=[ws]\d+[^=]*$/)) {
             cover = rawUrl.replace(/=[ws]\d+[^=]*$/, "=s1000-c-k-c0x00ffffff-no-rj");
           } else if (!rawUrl.includes('=s1000')) {
             cover = rawUrl + "=s1000-c-k-c0x00ffffff-no-rj";
           }
        }

        playlists.push({
          id: browseId, // Keep original browseId for API calls
          title,
          artist,
          cover: cover || `https://i.ytimg.com/vi/${browseId.replace('VL','')}/hqdefault.jpg`,
          videoCount
        });
    });
    
    // De-duplicate playlists by ID
    const uniquePlaylists = [];
    const seen = new Set();
    for (const p of playlists) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        uniquePlaylists.push(p);
      }
    }
    
    return uniquePlaylists;
  } catch (err) {
    console.error("YTM Playlist Search Error:", err);
    return [];
  }
}

async function getAlbumTracks(albumBrowseId) {
  try {
    const body = {
      context: getContext(),
      browseId: albumBrowseId
    };
    
    const res = await fetch(`${BASE_URL}/browse?key=${YOUTUBE_API_KEY}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(body)
    });
    
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const json = await res.json();
    
    const songs = [];
    let albumTitle = json.header?.musicDetailHeaderRenderer?.title?.runs?.map(r => r.text).join("") || null;
    
    const renderers = findRenderers(json);
    
    renderers.forEach(renderer => {
      const song = extractSongFromRenderer(renderer);
      if (song) songs.push(song);
    });
    
    return { title: albumTitle, tracks: songs };
  } catch (err) {
    console.error("YTM Album Fetch Error:", err);
    return { title: null, tracks: [] };
  }
}

async function getArtistImage(artistName) {
  try {
    const body = {
      context: getContext(),
      query: artistName,
      params: "EgWKAQIgAWoKEAoIExIEEAEQCQ%3D%3D"
    };
    
    const res = await fetch(`${BASE_URL}/search?key=${YOUTUBE_API_KEY}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(body)
    });
    
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const json = await res.json();
    
    const renderers = findRenderers(json);
    
    for (const renderer of renderers) {
      if (renderer.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails) {
        const thumbnails = renderer.thumbnail.musicThumbnailRenderer.thumbnail.thumbnails;
        const rawUrl = thumbnails.sort((a,b) => (b.width*b.height) - (a.width*a.height))?.[0]?.url;
        if (rawUrl) {
          if (rawUrl.match(/=[ws]\d+[^=]*$/)) {
            return rawUrl.replace(/=[ws]\d+[^=]*$/, "=s1000-c-k-c0x00ffffff-no-rj");
          } else if (!rawUrl.includes('=s1000')) {
            return rawUrl + "=s1000-c-k-c0x00ffffff-no-rj";
          }
          return rawUrl;
        }
      }
    }
  } catch (err) {
    console.error("YTM Artist Image Fetch Error:", err);
  }
  return null;
}

export {
  searchYoutubeSongs,
  searchYoutubePlaylists,
  getAlbumTracks,
  getArtistImage
};
