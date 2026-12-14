import React from 'react'
import CrudManager from '../../components/common/CrudManager.jsx'
import { resultsPdfManagementService } from '../../api/services.js'

// Result Check entries are stored through the CMS results-pdfs API (GET/POST/PUT/DELETE /api2/results-pdfs).
// A record is { id, title, pdfLink }; an uploaded file (sent as filePdf) replaces pdfLink with its stored URL.
export default function ResultCheck() {
  return (
    <CrudManager
        title="Result Check"
        subtitle="Add result-check entries with a title and a PDF/image file or an external link."
        service={resultsPdfManagementService}
        addLabel="Add Result"
        searchKeys={['title', 'pdfLink']}
        searchPlaceholder="Search by title or link…"
        columns={[
          { key: 'title', label: 'Title' },
          {
            key: 'pdfLink', label: 'File / Link',
            render: (r) => r.pdfLink
              ? <a href={r.pdfLink} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm" onClick={(event) => event.stopPropagation()}>View</a>
              : '—',
          },
        ]}
        fields={[
          { name: 'title', label: 'Title', type: 'text', required: true },
          { name: 'pdfLink', label: 'Link', type: 'url', placeholder: 'https://example.com/result-check.pdf' },
          { name: 'filePdf', label: 'Upload PDF / Image', type: 'file', accept: 'application/pdf,image/*' },
        ]}
        getRowId={(row) => row.id ?? row.resultsPdfId}
        initialFormValues={{ filePdf: '' }}
        transformSubmit={async (values) => {
          const title = (values.title ?? '').trim()
          const pdfLink = (values.pdfLink ?? '').trim()
          const filePdf = values.filePdf instanceof File ? values.filePdf : null

          if (!title) {
            throw new Error('Title is required')
          }
          if (!filePdf && !pdfLink) {
            throw new Error('Please provide either a file or a link')
          }

          // The backend overwrites pdfLink on update, so the existing link must always be sent back.
          return { title, pdfLink, filePdf }
        }}
      />
  )
}
