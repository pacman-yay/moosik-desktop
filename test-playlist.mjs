import fs from 'fs';
const YOUTUBE_API_KEY = "AIzaSyC9XL3ZjWddXya6ARLLpcQ3qvfPgpaXppg"
const BASE_URL = "https://music.youtube.com/youtubei/v1"

const getHeaders = () => ({
  "Content-Type": "application/json",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "X-Youtube-Client-Name": "67",
  "X-Youtube-Client-Version": "1.20240101.01.00"
})

const getContext = () => ({
  client: {
    clientName: "WEB_REMIX",
    clientVersion: "1.20240101.00.00"
  }
})

async function test() {
  const body = {
    context: getContext(),
    query: "A.R. Rahman mix playlist",
    params: "EgWKAQIQAWoKEAoIExIEEAEQCQ%3D%3D"
  }
  
  const res = await fetch(`${BASE_URL}/search?key=${YOUTUBE_API_KEY}`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ context: getContext(), query: "A.R. Rahman mix playlist" }) // NO PARAMS
  });
  const json = await res.json();
  
  const tabs = json.contents?.tabbedSearchResultsRenderer?.tabs || [];
  const sectionList = tabs[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
  
  for (const section of sectionList) {
    const title = section.musicShelfRenderer?.title?.runs?.[0]?.text;
    console.log("Found section:", title);
    if (title && (title.toLowerCase().includes("playlist") || title.toLowerCase().includes("community"))) {
      console.log(`Playlists in ${title}:`, section.musicShelfRenderer.contents.length);
    }
  }
}

test();
