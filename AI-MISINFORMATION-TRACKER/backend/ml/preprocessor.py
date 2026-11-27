import re
import string
from typing import List, Dict, Any
import nltk
from nltk.corpus import stopwords

# Download stopwords quietly if not present
try:
    nltk.data.find('corpora/stopwords')
except LookupError:
    nltk.download('stopwords', quiet=True)

STOP_WORDS = set(stopwords.words('english'))

# Try loading spacy model or provide graceful fallback
nlp = None
try:
    import spacy
    nlp = spacy.load("en_core_web_sm")
except Exception as e:
    print(f"[Preprocessor] SpaCy note: {e}. Using NLTK fallback.")


def clean_text(text: str) -> str:
    """
    Cleans raw textual content:
    - Strips URLs, mentions, hashtags
    - Removes punctuation and numeric anomalies
    - Collapses whitespace
    - Lowercases
    """
    if not text or not isinstance(text, str):
        return ""

    # Remove URLs
    text = re.sub(r'http\S+|www\.\S+', '', text)
    # Remove HTML tags
    text = re.sub(r'<.*?>', '', text)
    # Remove mentions and hashtags symbols
    text = re.sub(r'[@#]\S+', '', text)
    # Remove non-ascii
    text = text.encode('ascii', 'ignore').decode('utf-8')
    # Remove punctuation
    text = text.translate(str.maketrans('', '', string.punctuation))
    # Remove extra spaces
    text = re.sub(r'\s+', ' ', text).strip().lower()
    return text


def preprocess_text(text: str) -> Dict[str, Any]:
    """
    Full NLP preprocessing pipeline:
    - Cleans raw text
    - SpaCy lemmatization and entity identification
    - Stopword removal
    - Token generation
    """
    cleaned = clean_text(text)
    
    tokens: List[str] = []
    lemmas: List[str] = []
    entities: List[Dict[str, str]] = []

    if nlp and cleaned:
        doc = nlp(cleaned)
        for token in doc:
            if not token.is_stop and not token.is_punct and len(token.text) > 2:
                tokens.append(token.text)
                lemmas.append(token.lemma_)
        
        for ent in doc.ents:
            entities.append({
                "text": ent.text,
                "label": ent.label_
            })
    else:
        # NLTK / Regex tokenization fallback
        words = cleaned.split()
        for w in words:
            if w not in STOP_WORDS and len(w) > 2:
                tokens.append(w)
                lemmas.append(w)

    return {
        "original_text": text,
        "clean_text": " ".join(lemmas) if lemmas else cleaned,
        "tokens": tokens,
        "lemmas": lemmas,
        "entities": entities
    }
