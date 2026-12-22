import axios from "axios";

const googleTranslateFunctionUrl =
  "https://australia-southeast1-cloud-translate-518110.cloudfunctions.net/google-translate";
const legacyCloudFunctionUrl =
  "https://australia-southeast1-ko-en-cards.cloudfunctions.net/Ko-En-Cards";
const localApi = axios.create({ baseURL: "http://localhost:3002" });

export const requestTranslation = <T,>(
  source: string,
  target: string,
  text: string,
) => axios.post<T>(googleTranslateFunctionUrl, { source, target, text });

export const defineWord = <T,>(text: string, to: string) =>
  import.meta.env.DEV
    ? localApi.get<T>("/define", { params: { text, to } })
    : axios.get<T>(legacyCloudFunctionUrl, { params: { word: text, to } });

export const searchImages = <T,>(word: string) =>
  import.meta.env.DEV
    ? localApi.get<T>("/images", { params: { word } })
    : axios.get<T>(legacyCloudFunctionUrl, { params: { word } });
