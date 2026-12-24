SELECT
    w.id AS workspace_id,
    COUNT(DISTINCT d.id) AS total_documents,
    COUNT(c.id) AS total_chunks
FROM public.workspaces w
LEFT JOIN public.documents d
    ON d.workspace_id = w.id
LEFT JOIN public.document_chunks c
    ON c.document_id = d.id
GROUP BY w.id;