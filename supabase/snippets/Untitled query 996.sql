SELECT
    d.name,
    d.status,
    COUNT(c.id) AS total_chunks
FROM public.documents d
LEFT JOIN public.document_chunks c
    ON c.document_id = d.id
GROUP BY d.id, d.name, d.status;