const express = require("express");
const cors = require("cors");
const axios = require("axios");

const app = express();
const cloudFunctionUrl =
  "https://australia-southeast1-ko-en-cards.cloudfunctions.net/Ko-En-Cards";

app.use(cors());
app.use(express.json());

const proxyResponse = async (res, upstreamRequest, operation) => {
  try {
    const response = await upstreamRequest;
    return res.status(response.status).json(response.data);
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      return res.status(error.response.status).json(error.response.data);
    }

    console.error(
      `${operation} proxy failed:`,
      error instanceof Error ? error.message : "Unknown error"
    );
    return res.status(502).json({ error: `${operation} service is unavailable.` });
  }
};

app.post("/translate", (req, res) =>
  proxyResponse(res, axios.post(cloudFunctionUrl, req.body), "Translation")
);

app.get("/define", (req, res) =>
  proxyResponse(
    res,
    axios.get(cloudFunctionUrl, {
      params: { word: req.query.text, to: req.query.to },
    }),
    "Definition"
  )
);

app.get("/images", (req, res) =>
  proxyResponse(
    res,
    axios.get(cloudFunctionUrl, { params: { word: req.query.word } }),
    "Image search"
  )
);

const PORT = process.env.PORT || 3002;

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
