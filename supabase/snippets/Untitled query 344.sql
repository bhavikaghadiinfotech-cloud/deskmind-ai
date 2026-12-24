SELECT document_id, COUNT(*) AS total_chunks
FROM public.document_chunks
GROUP BY document_id;