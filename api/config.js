// 페이지가 쓰는 공개 설정. 앰플리튜드 API Key는 웹페이지에 넣도록 만든 공개 키라 돌려줘도 된다.
// Secret Key는 여기에 두지 않는다. 환경변수 AMPLITUDE_API_KEY가 있으면 그 값을 먼저 쓴다.
const DEFAULT_AMPLITUDE_KEY = 'eb7ed44e0875da8c724084c619fda525';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'public, max-age=300');
  const key = (process.env.AMPLITUDE_API_KEY || DEFAULT_AMPLITUDE_KEY).trim();
  return res.status(200).json({ amplitudeKey: /^[0-9a-f]{32}$/i.test(key) ? key : '' });
}
