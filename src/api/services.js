import api, { apiUpload, dynamicApi, dynamicApiUpload, rootApi, tokenStore } from './axiosConfig'

// ---------------------------------------------------------------------
// Generic CRUD factory — matches the pattern used across your Spring Boot
// controllers (District/Taluka/Center/Coordinator/Gallery/etc all expose
// GET/POST/PUT/DELETE on the same base path).
// ---------------------------------------------------------------------
export const makeCrudService = (basePath) => ({
  getAll: (params) => api.get(basePath, { params }).then((r) => r.data),
  getById: (id) => api.get(`${basePath}/${id}`).then((r) => r.data),
  create: (payload) => api.post(basePath, payload).then((r) => r.data),
  update: (id, payload) => api.put(`${basePath}/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`${basePath}/${id}`).then((r) => r.data),
})

export const makeDynamicCrudService = (basePath) => ({
  getAll: (params) => dynamicApi.get(basePath, { params }).then((r) => r.data),
  getById: (id) => dynamicApi.get(`${basePath}/${id}`).then((r) => r.data),
  create: (payload) => dynamicApi.post(basePath, payload).then((r) => r.data),
  update: (id, payload) => dynamicApi.put(`${basePath}/${id}`, payload).then((r) => r.data),
  remove: (id) => dynamicApi.delete(`${basePath}/${id}`).then((r) => r.data),
})


const getResponseData = (response) => response?.data ?? {}

const extractToken = (payload, response) => {
  const candidates = [
    payload?.token,
    payload?.accessToken,
    payload?.jwt,
    payload?.jwtToken,
    payload?.authorization,
    payload?.data?.token,
    payload?.data?.accessToken,
    payload?.data?.jwt,
    payload?.admin?.token,
    payload?.user?.token,
    response?.headers?.authorization,
    response?.headers?.Authorization,
    response?.headers?.['x-auth-token'],
    response?.headers?.['X-Auth-Token'],
  ]

  return candidates.find((value) => typeof value === 'string' && value.trim()) || null
}

const extractUser = (payload) => {
  const source = payload?.user || payload?.admin || payload?.profile || payload?.data?.user || payload?.data?.admin || payload?.data?.profile || payload || {}
  const name = source?.fullName || source?.name || source?.adminName || source?.displayName || payload?.fullName || payload?.name || payload?.email || payload?.username || ''
  const email = source?.email || source?.adminEmail || payload?.email || payload?.username || ''
  const rawRole = source?.role || source?.authority || payload?.role || payload?.authority
  const role = typeof rawRole === 'string' ? rawRole : rawRole?.roleName || rawRole?.name || ''
  const userId = source?.id || source?.userId || source?.adminId || payload?.id || payload?.userId || payload?.adminId || null

  if (!name && !email && !role && !userId) return null

  return {
    userId,
    fullName: name,
    name,
    email,
    role,
  }
}

// ---------------- Auth ----------------
export const authService = {
  login: async (email, password) => {
    const response = await api.post('/auth/login', {
      email,
      password,
    })

    const payload = getResponseData(response)
    const token = extractToken(payload, response)
    const user = extractUser(payload)

    return {
      token,
      user,
      payload,
    }
  },
  me: async () => {
    const response = await api.get('/auth/me')
    const payload = getResponseData(response)
    return extractUser(payload)
  },
}

// ---------------- Location hierarchy ----------------
export const districtService = makeCrudService('/districts')
export const talukaService = makeCrudService('/talukas')
export const centerService = makeCrudService('/centers')
export const coordinatorService = makeCrudService('/coordinators')

// ---------------- Schools ----------------
export const schoolService = makeCrudService('/schools')

export const talukasByDistrict = (districtId) =>
  api.get(`/talukas/district/${districtId}`).then((r) => r.data)
export const centersByTaluka = (talukaId) =>
  api.get(`/centers/taluka/${talukaId}`).then((r) => r.data)

// ---------------- Users / Admins ----------------
export const userService = makeCrudService('/users')

// ---------------- Students ----------------
export const studentService = {
  getAll: (params) => api.get('/students', { params }).then((r) => r.data),
  getById: (id) => api.get(`/students/${id}`).then((r) => r.data),
  create: (payload) => api.post('/students', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/students/${id}`, payload).then((r) => r.data),
  remove: async (id) => {
    return (await api.delete(`/students/${id}`)).data
  },
}

// ---------------- Website management ----------------
export const galleryService = {
  getAll: () => dynamicApi.get('/getAllGalleries', { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
  getById: (id) => dynamicApi.get(`/getGalleryById/${id}`, { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
  create: (values, images) => {
    const form = new FormData()
    form.append('gallery', JSON.stringify(values))
    form.append('url', getWebsiteRequestParams().url)
    images.forEach((image) => form.append('images', image))
    return dynamicApiUpload.post('/createGallery', form).then((r) => r.data)
  },
  update: (id, values, images) => {
    const form = new FormData()
    form.append('gallery', JSON.stringify(values))
    form.append('url', getWebsiteRequestParams().url)
    images.forEach((image) => form.append('newImages', image))
    return dynamicApiUpload.put(`/updateGallery/${id}`, form).then((r) => r.data)
  },
  remove: (id) => dynamicApi.delete(`/deleteGallery/${id}`, { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
}
export const topperService = {
  getAll: () => dynamicApi.get('/getAllToppers', { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
  getById: (id) => dynamicApi.get(`/getTopperById/${id}`, { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
  create: (values, image) => {
    const form = new FormData()
    form.append('topper', new Blob([JSON.stringify(values)], { type: 'application/json' }))
    form.append('url', getWebsiteRequestParams().url)
    if (image) form.append('topperImage', image)
    return dynamicApiUpload.post('/createTopper', form).then((r) => r.data)
  },
  update: (id, values, image) => {
    const form = new FormData()
    form.append('topper', new Blob([JSON.stringify(values)], { type: 'application/json' }))
    form.append('url', getWebsiteRequestParams().url)
    if (image) form.append('topperImage', image)
    return dynamicApiUpload.put(`/updateTopper/${id}`, form).then((r) => r.data)
  },
  remove: (id) => dynamicApi.delete(`/deleteTopper/${id}`, { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
}
export const testimonialService = {
  getAll: () => dynamicApi.get('/getAllTestimonials', { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
  getById: (id) => dynamicApi.get(`/getTestimonialById/${id}`, { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
  create: (values, image) => {
    const form = new FormData()
    form.append('testimonial', JSON.stringify(values))
    form.append('url', getWebsiteRequestParams().url)
    form.append('testimonialImage', image)
    return dynamicApiUpload.post('/createTestimonial', form).then((r) => r.data)
  },
  update: (id, values, image) => {
    const form = new FormData()
    form.append('testimonial', JSON.stringify(values))
    form.append('url', getWebsiteRequestParams().url)
    if (image) form.append('testimonialImage', image)
    return dynamicApiUpload.put(`/updateTestimonial/${id}`, form).then((r) => r.data)
  },
  remove: (id) => dynamicApi.delete(`/deleteTestimonial/${id}`, { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
}
export const courseService = {
  getAll: () => dynamicApi.get('/getAllCourses', { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
  getById: (id) => dynamicApi.get(`/getCourseById/${id}`, { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
  create: (values, image) => {
    const form = new FormData()
    form.append('course', JSON.stringify(values))
    form.append('url', getWebsiteRequestParams().url)
    form.append('courseImage', image)
    return dynamicApiUpload.post('/createCourse', form).then((r) => r.data)
  },
  update: (id, values, image) => {
    const form = new FormData()
    form.append('course', JSON.stringify(values))
    form.append('url', getWebsiteRequestParams().url)
    if (image) form.append('courseImage', image)
    return dynamicApiUpload.put(`/updateCourse/${id}`, form).then((r) => r.data)
  },
  remove: (id) => dynamicApi.delete(`/deleteCourse/${id}`, { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
}
export const downloadService = makeCrudService('/downloads')
export const resultsPdfManagementService = {
  getAll: () => dynamicApi.get('/results-pdfs').then((r) => r.data),
  getById: (id) => dynamicApi.get(`/results-pdfs/${id}`).then((r) => r.data),
  create: ({ filePdf, ...resultsPdf }) => {
    const form = new FormData()
    form.append('resultsPdfJson', JSON.stringify(resultsPdf))
    if (filePdf instanceof File) form.append('filePdf', filePdf)
    return dynamicApiUpload.post('/results-pdfs', form).then((r) => r.data)
  },
  update: (id, { filePdf, ...resultsPdf }) => {
    const form = new FormData()
    form.append('resultsPdfJson', JSON.stringify(resultsPdf))
    if (filePdf instanceof File) form.append('filePdf', filePdf)
    return dynamicApiUpload.put(`/results-pdfs/${id}`, form).then((r) => r.data)
  },
  remove: (id) => dynamicApi.delete(`/results-pdfs/${id}`).then((r) => r.data),
}
export const footerService = {
  get: async () => {
    const response = await dynamicApi.get('/getAllFooters', {
      params: { url: getWebsiteRequestParams().url },
    })
    const rows = Array.isArray(response.data) ? response.data : response.data?.content || []
    return rows[0] || {}
  },
  update: (payload) => {
    const request = payload?.id
      ? dynamicApi.put(`/updateFooter/${payload.id}`, payload, {
        params: { url: getWebsiteRequestParams().url },
      })
      : dynamicApi.post('/createFooter', payload, {
        params: { url: getWebsiteRequestParams().url },
      })

    return request.then((r) => r.data)
  },
}
export const visionMissionService = {
  get: () => dynamicApi.get('/website/vision-mission').then((r) => r.data),
  update: (payload) => dynamicApi.put('/website/vision-mission', payload).then((r) => r.data),
}
export const contactService = {
  get: async () => {
    try {
      const response = await dynamicApi.get('/contact-us', {
        headers: { Authorization: `Bearer ${tokenStore.get() || ''}` },
      })
      return response.data || {}
    } catch (error) {
      if (error?.response?.status === 404) return {}
      throw error
    }
  },
  create: (payload) => dynamicApi.post('/contact-us', payload, {
    headers: { Authorization: `Bearer ${tokenStore.get() || ''}` },
  }).then((r) => r.data),
  update: (payload) => dynamicApi.put('/contact-us', payload, {
    headers: { Authorization: `Bearer ${tokenStore.get() || ''}` },
  }).then((r) => r.data),
}
export const contactFormService = {
  getAll: () => dynamicApi.get('/getAllContactForms', { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
  markAsReplied: (id, isReplied) => dynamicApi.put(`/markContactFormAsReplied/${id}`, null, {
    params: { isReplied: Boolean(isReplied) },
  }).then((r) => r.data),
}
export const notificationService = makeDynamicCrudService('/notifications')
export const faqService = makeDynamicCrudService('/faqs')
export const examSectionService = {
  get: () => dynamicApi.get('/exam-section').then((r) => r.status === 204 ? {} : r.data),
  update: (payload) => dynamicApi.put('/exam-section', payload).then((r) => r.data),
}

const dynamicMediaService = ({ listPath, createPath, updatePath, deletePath, jsonField, imageField, serializeValues, normalizeRow }) => ({
  getAll: () => dynamicApi.get(listPath, {
    params: { url: getWebsiteRequestParams().url },
  }).then((r) => {
    const rows = Array.isArray(r.data) ? r.data : r.data?.content || []
    return normalizeRow ? rows.map(normalizeRow) : r.data
  }),
  create: (values, image) => {
    const form = new FormData()
    form.append(jsonField, JSON.stringify(serializeValues ? serializeValues(values) : values))
    form.append('url', getWebsiteRequestParams().url)
    if (image) form.append(imageField, image)
    return dynamicApiUpload.post(createPath, form).then((r) => r.data)
  },
  update: (id, values, image) => {
    const form = new FormData()
    form.append(jsonField, JSON.stringify(serializeValues ? serializeValues(values) : values))
    form.append('url', getWebsiteRequestParams().url)
    if (image) form.append(imageField, image)
    return dynamicApiUpload.put(`${updatePath}/${id}`, form).then((r) => r.data)
  },
  remove: (id) => dynamicApi.delete(`${deletePath}/${id}`, {
    params: { url: getWebsiteRequestParams().url },
  }).then((r) => r.data),
})

export const heroSectionService = dynamicMediaService({
  listPath: '/getAllHeroSections',
  createPath: '/createHeroSection',
  updatePath: '/updateHeroSection',
  deletePath: '/deleteHeroSection',
  jsonField: 'heroSection',
  imageField: 'heroSectionImage',
})

export const marqueeService = {
  get: async () => {
    const response = await dynamicApi.get('/marquee')
    return response.data || {}
  },
  update: (payload) => dynamicApi.put('/marquee', payload).then((r) => r.data),
}

export const mentorService = dynamicMediaService({
  listPath: '/api/mentors',
  createPath: '/api/mentors',
  updatePath: '/api/mentors',
  deletePath: '/api/mentors',
  jsonField: 'mentor',
  imageField: 'mentorImage',
  serializeValues: (values) => ({
    mentorName: values.title,
    description: values.description,
    active: true,
    position: Number(values.position) || 1,
  }),
  normalizeRow: (row) => ({
    ...row,
    title: row.mentorName ?? row.name ?? row.title ?? '',
    description: row.description ?? '',
    image: row.image ?? row.mentorImage ?? '',
    link: row.link ?? '',
    position: row.position ?? 1,
  }),
})

const getWebsiteRequestParams = (user = {}) => ({
  url: import.meta.env.VITE_DYNAMIC_PROFILE_URL?.trim() || import.meta.env.VITE_WEBSITE_URL?.trim() || window.location.origin,
  role: user?.role || 'ADMIN',
  email: user?.email || '',
})

export const aboutUsService = {
  getAll: (user) => dynamicApi.get('/getAllAboutUs', { params: { url: getWebsiteRequestParams(user).url } }).then((r) => r.data),
  create: (values, image, user) => {
    const form = new FormData()
    form.append('aboutUs', JSON.stringify(values))
    form.append('url', getWebsiteRequestParams(user).url)
    if (image) form.append('aboutUsImageName', image)
    return dynamicApiUpload.post('/createAboutUs', form).then((r) => r.data)
  },
  update: (id, values, image, user) => {
    const form = new FormData()
    form.append('aboutUs', JSON.stringify(values))
    const params = getWebsiteRequestParams(user)
    form.append('role', params.role)
    form.append('email', params.email)
    form.append('url', params.url)
    if (image) form.append('aboutUsImage', image)
    return dynamicApiUpload.put(`/updateAboutUs/${id}`, form).then((r) => r.data)
  },
  remove: (id, user) => dynamicApi.delete(`/deleteAboutUs/${id}`, { params: getWebsiteRequestParams(user) }).then((r) => r.data),
}

export const visionMissionDynamicService = {
  getAll: () => dynamicApi.get('/getAllVisionMissions', { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
  create: (values, image) => {
    const form = new FormData()
    form.append('vm', JSON.stringify(values))
    form.append('url', getWebsiteRequestParams().url)
    if (image) form.append('directorImage', image)
    return dynamicApiUpload.post('/createVisionMission', form).then((r) => r.data)
  },
  update: (id, values, image) => {
    const form = new FormData()
    form.append('vm', JSON.stringify(values))
    form.append('url', getWebsiteRequestParams().url)
    if (image) form.append('directorImage', image)
    return dynamicApiUpload.put(`/updateVisionMission/${id}`, form).then((r) => r.data)
  },
  remove: (id) => dynamicApi.delete(`/deleteVisionMission/${id}`, { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
}

export const awardService = {
  getAll: () => dynamicApi.get('/getAllAwards', { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
  create: (values, image) => {
    const form = new FormData()
    form.append('award', JSON.stringify(values))
    form.append('url', getWebsiteRequestParams().url)
    form.append('awardImageName', image)
    return dynamicApiUpload.post('/createAward', form).then((r) => r.data)
  },
  update: (id, values, image) => {
    const form = new FormData()
    form.append('award', JSON.stringify(values))
    form.append('url', getWebsiteRequestParams().url)
    if (image) form.append('awardImage', image)
    return dynamicApiUpload.put(`/updateAward/${id}`, form).then((r) => r.data)
  },
  remove: (id) => dynamicApi.delete(`/deleteAward/${id}`, { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
}

export const facultyService = {
  getAll: () => dynamicApi.get('/getAllFacilities', { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
  create: (values, image) => {
    const form = new FormData()
    form.append('facility', JSON.stringify(values))
    form.append('url', getWebsiteRequestParams().url)
    form.append('facilityImageName', image)
    return dynamicApiUpload.post('/createFacility', form).then((r) => r.data)
  },
  update: (id, values, image) => {
    const form = new FormData()
    form.append('facility', JSON.stringify(values))
    form.append('url', getWebsiteRequestParams().url)
    if (image) form.append('facilityImage', image)
    return dynamicApiUpload.put(`/updateFacility/${id}`, form).then((r) => r.data)
  },
  remove: (id) => dynamicApi.delete(`/deleteFacility/${id}`, { params: { url: getWebsiteRequestParams().url } }).then((r) => r.data),
}

// ---------------- Sankalp Exam ----------------
export const syllabusService = {
  getAll: () => api.get('/getAllSyllabus').then((r) => r.data),
  getById: (id) => api.get(`/getSyllabusById/${id}`).then((r) => r.data),
  create: (payload) => {
    const form = new FormData()
    const { syllabusFile, ...syllabus } = payload
    form.append('syllabus', JSON.stringify(syllabus))
    form.append('syllabusFile', syllabusFile)
    return apiUpload.post('/createSyllabus', form).then((r) => r.data)
  },
  update: (id, payload) => {
    const form = new FormData()
    const { syllabusFile, ...syllabus } = payload
    form.append('syllabus', JSON.stringify(syllabus))
    form.append('syllabusFile', syllabusFile)
    return apiUpload.put(`/updateSyllabus/${id}`, form).then((r) => r.data)
  },
  remove: (id) => api.delete(`/deleteSyllabus/${id}`).then((r) => r.data),
}
export const resultCheckService = makeCrudService('/sankalp/results')
export const resultPdfService = makeCrudService('/sankalp/result-pdfs')
export const categoryService = makeCrudService('/categories')

export const vmMaterialTypeService = {
  getAll: async () => {
    const response = await api.get('/vmMaterialType/AllVMMaterialTypes')
    const payload = response?.data
    const rows = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.content)
          ? payload.content
          : []

    return rows.map((row) => ({
      id: row?.id ?? row?.materialTypeId ?? row?.materialtypeId ?? row?.materialType?.id,
      materialtype: row?.materialtype ?? row?.materialType ?? row?.name ?? row?.materialTypeName ?? row?.typeName ?? '',
      ...row,
    }))
  },
  create: async (name) => {
    const materialtype = typeof name === 'string' ? name.trim() : name?.materialtype?.trim?.() || ''
    if (!materialtype) throw new Error('Material type name is required')

    const payload = { materialtype }
    const response = await api.post('/vmMaterialType/createVMMaterialType', payload)
    return response.data
  },
  remove: (id) => api.delete(`/vmMaterialType/deleteVMMaterialType/${id}`),
}

export const vmCategoryService = {
  getAll: async () => {
    const response = await api.get('/vmCategory/AllVMCategories')
    const payload = response?.data
    const rows = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.content)
          ? payload.content
          : []

    return rows.map((row) => ({
      id: row?.id ?? row?.categoryId,
      categoryName: row?.categoryName ?? row?.name ?? row?.category_name,
     thumbnail: row?.thumbnail ?? row?.imageUrl ?? row?.thumbnailUrl ?? '',
      materialTypeId: row?.materialTypeId ?? row?.materialtypeId ?? row?.materialTypeId ?? row?.vmMaterialType?.id,
      materialTypeName: row?.materialTypeName ?? row?.materialtypeName ?? row?.materialType?.materialtype ?? row?.vmMaterialType?.materialtype ?? row?.materialtype ?? '',
      ...row,
    }))
  },
  getByMaterialType: async (materialTypeName) => {
    const value = materialTypeName?.trim()
    if (!value) return []

    const response = await api.get('/vmCategory/VMCategoriesByMaterialType', {
      params: { materialTypeName: value },
    })

    const payload = response?.data
    const rows = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.content)
          ? payload.content
          : []

    return rows.map((row) => ({
      id: row?.id ?? row?.categoryId,
      categoryName: row?.categoryName ?? row?.name ?? row?.category_name,
      thumbnail: row?.thumbnail ?? row?.imageUrl ?? row?.thumbnailUrl ?? '',
      materialTypeId: row?.materialTypeId ?? row?.materialtypeId ?? row?.vmMaterialType?.id,
      materialTypeName: row?.materialTypeName ?? row?.materialtypeName ?? row?.vmMaterialType?.materialtype ?? '',
      ...row,
    }))
  },
  create: async ({ name, materialTypeId, createdDate, thumbnailFile }) => {
    if (!thumbnailFile) throw new Error('A category thumbnail is required')

    const form = new FormData()
    form.append('name', name?.trim())
    form.append('createdDate', createdDate || new Date().toISOString().slice(0, 10))
    if (materialTypeId != null) form.append('materialtype_id', String(materialTypeId))
    form.append('thumbnail', thumbnailFile)

    const response = await api.post('/vmCategory/createVMCategory', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  },
  remove: (id) => api.delete(`/vmCategory/deleteVMCategory/${id}`),
}

export const vmSubCategoryService = {
  getAll: async () => {
    const response = await api.get('/vmSubCategory/AllVMSubCategories')
    const payload = response?.data
    const rows = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.content)
          ? payload.content
          : []

    return rows.map((row) => ({
      id: row?.id ?? row?.subcategoryId,
      subcategoryName: row?.subcategoryName ?? row?.subCategoryName ?? row?.name,
      categoryId: row?.categoryId ?? row?.vmCategory?.id ?? row?.category?.id,
      categoryName: row?.categoryName ?? row?.vmCategory?.categoryName ?? row?.category?.categoryName ?? '',
      ...row,
    }))
  },
  getByCategoryName: async (categoryName) => {
    const value = categoryName?.trim()
    if (!value) return []

    const response = await api.get('/vmSubCategory/VMsubcategoryByCategory', {
      params: { categoryName: value },
    })
    const payload = response?.data
    const rows = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.content)
          ? payload.content
          : []

    return rows.map((row) => ({
      id: row?.id ?? row?.subcategoryId,
      subcategoryName: row?.subcategoryName ?? row?.subCategoryName ?? row?.name,
      categoryId: row?.categoryId ?? row?.vmCategory?.id ?? row?.category?.id,
      categoryName: row?.categoryName ?? row?.vmCategory?.categoryName ?? row?.category?.categoryName ?? '',
      ...row,
    }))
  },
  create: async ({ categoryId, subcategoryName }) => {
    const name = String(subcategoryName || '').trim()
    if (!name) throw new Error('Subcategory name is required')
    if (!categoryId) throw new Error('Category is required')

    const payload = { categoryId, subcategoryName: name }
    const response = await api.post('/vmSubCategory/createVMSubCategory', payload)
    return response.data
  },
  remove: (id) => api.delete(`/vmSubCategory/deleteVMSubcategory/${id}`),
}

export const vmMaterialService = {
  getAll: async () => {
    const response = await api.get('/vmMaterial/AllVMMaterials')
    const payload = response?.data
    return Array.isArray(payload) ? payload : payload?.data || payload?.content || []
  },
  create: async ({ materialType, saveToDevice, status, mrp, price, validity, chapterName, seo, discription, subcategoryId, demoPdf, pdfFile, thumbnailFile }) => {
    if (!materialType || subcategoryId == null || !demoPdf || !pdfFile || !thumbnailFile) {
      throw new Error('Material type, subcategory, PDF, thumbnail, and demo PDF are required')
    }

    const form = new FormData()
    form.append('materialtype', materialType)
    form.append('saveToDevice', String(Boolean(saveToDevice)))
    form.append('status', status)
    form.append('mrp', String(mrp))
    form.append('price', String(price))
    form.append('validity', String(validity))
    form.append('chapterName', chapterName)
    if (seo) form.append('seo', seo)
    form.append('discription', discription)
    form.append('subcategory.id', String(subcategoryId))
    form.append('demoPdf', demoPdf)
    form.append('pdfFile', pdfFile)
    form.append('thumbnailFile', thumbnailFile)

    const response = await api.post('/vmMaterial/createVMMaterial', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  },
  remove: (id) => api.delete(`/vmMaterial/deleteVMMaterial/${id}`),
  toggleDownload: (id) => api.put(`/vmMaterial/toggledownload/${id}`),
}

export const sectionService = {
  getAll: () => rootApi.get('/sections').then((r) => r.data),
  getById: (id) => rootApi.get(`/sections/${id}`).then((r) => r.data),
  create: (payload) => rootApi.post('/sections', payload).then((r) => r.data),
  update: (id, payload) => rootApi.put(`/sections/${id}`, payload).then((r) => r.data),
  remove: (id) => rootApi.delete(`/sections/${id}`).then((r) => r.data),
}
export const questionService = {
  getAll: () => api.get('/questions').then((r) => r.data),
  getById: (id) => api.get(`/questions/${id}`).then((r) => r.data),
  create: async (payload, files = {}) => {
    const form = new FormData()
    const requestPayload = {
      ...payload,
      sectionId: payload?.sectionId == null || payload?.sectionId === '' ? null : Number(payload.sectionId),
      active: payload?.active ?? true,
    }

    form.append('questionRequestJson', JSON.stringify(requestPayload))

    appendQuestionFiles(form, files)

    return apiUpload.post('/questions', form).then((r) => r.data)
  },
  update: async (id, payload, files = {}) => {
    const form = new FormData()
    const requestPayload = {
      ...payload,
      sectionId: payload?.sectionId == null || payload?.sectionId === '' ? null : Number(payload.sectionId),
      active: payload?.active ?? true,
    }

    form.append('questionRequestJson', JSON.stringify(requestPayload))

    appendQuestionFiles(form, files)

    return apiUpload.put(`/questions/${id}`, form).then((r) => r.data)
  },
  remove: (id) => api.delete(`/questions/${id}`).then((r) => r.data),
}

function appendQuestionFiles(form, files) {
  const questionImage = files.questionImageFile || files.questionImage || files.createQuestionFile
  if (questionImage) form.append('createQuestionFile', questionImage)

  for (const key of ['optionAFile', 'optionBFile', 'optionCFile', 'optionDFile', 'answerSupportingFile']) {
    if (files[key]) form.append(key, files[key])
  }
}
export const examService = {
  getAll: () => api.get('/exams').then((r) => r.data),
  getById: (id) => api.get(`/exams/${id}`).then((r) => r.data),
  getRanking: (id) => api.get(`/leaderboard/exam/${id}`).then((r) => r.data),
  create: (values, image) => {
    const form = new FormData()
    form.append('exam', JSON.stringify(values))
    if (image) form.append('examImage', image)
    return apiUpload.post('/exams', form).then((r) => r.data)
  },
  update: (id, values, image) => {
    const form = new FormData()
    form.append('exam', JSON.stringify(values))
    if (image) form.append('examImage', image)
    return apiUpload.put(`/exams/${id}`, form).then((r) => r.data)
  },
  remove: (id) => api.delete(`/exams/${id}`).then((r) => r.data),
}

// Dashboard graphs. Backend (DashboardController) needs type = DAY | MONTH | YEAR and
// BOTH years and month for every type: DAY uses years='YYYY' + month=1-12, MONTH uses years='YYYY',
// YEAR uses years='YYYY-YYYY'. Ebook/testSeries return { type, data: [{ period, orderCount, totalAmount }] };
// students returns { type, data: [{ period, count }] }.
export const dashboardService = {
  getEbook: ({ type, years, month }) => api.get('/dashboard/ebook', { params: { type, years, month } }).then((r) => r.data),
  getTestSeries: ({ type, years, month }) => api.get('/dashboard/testSeries', { params: { type, years, month } }).then((r) => r.data),
  getStudents: ({ type, years, month }) => api.get('/dashboard/students', { params: { type, years, month } }).then((r) => r.data),
}

// Test series purchase list (GET /api/userTestSeries/AllUserTestSeries): [{ id, vUser, testSeries, paidAmount }]
export const userTestSeriesService = {
  getAll: () => api.get('/userTestSeries/AllUserTestSeries').then((r) => r.data),
}

export const examAttemptService = {
  start: (examId, testSeriesId = null) => api.post('/exam-attempts/start', null, {
    params: { examId, testSeriesId },
  }).then((r) => r.data),
  getQuestions: (attemptId) => api.get(`/exam-attempts/${attemptId}/questions`).then((r) => r.data),
  saveAnswer: (attemptId, payload) => api.post(`/exam-attempts/${attemptId}/answers`, payload).then((r) => r.data),
  submit: (attemptId) => api.post(`/exam-attempts/${attemptId}/submit`).then((r) => r.data),
  getResult: (attemptId) => api.get(`/exam-attempts/${attemptId}/result`).then((r) => r.data),
}

export const resultService = {
  getAll: () => api.get('/results').then((r) => r.data),
  getById: (id) => api.get(`/results/${id}`).then((r) => r.data),
  publish: (id) => api.put(`/results/${id}/publish`).then((r) => r.data),
  publishAll: (ids) => api.put('/results/publishAllResults', ids).then((r) => r.data),
}
export const examQuestionService = {
  getAll: (examId) => api.get(`/exams/${examId}/questions`).then((r) => r.data),
  add: (examId, payload) => api.post(`/exams/${examId}/questions`, payload).then((r) => r.data),
  remove: (examId, questionId) => api.delete(`/exams/${examId}/questions/${questionId}`).then((r) => r.data),
  updateSequence: (examId, questionId, sequence) => api.put(`/exams/${examId}/questions/${questionId}/sequence`, sequence).then((r) => r.data),
  updateMarks: (examId, questionId, marks) => api.put(`/exams/${examId}/questions/${questionId}/marks`, marks).then((r) => r.data),
}
export const testSeriesService = {
  getAll: () => api.get('/test-series').then((r) => r.data),
  getById: (id) => api.get(`/test-series/${id}`).then((r) => r.data),
  create: (values, image) => {
    const form = new FormData()
    form.append('testSeries', JSON.stringify(values))
    if (image) form.append('testSeriesImage', image)
    return apiUpload.post('/test-series', form).then((r) => r.data)
  },
  update: (id, values, image) => {
    const form = new FormData()
    form.append('testSeries', JSON.stringify(values))
    if (image) form.append('testSeriesImage', image)
    return apiUpload.put(`/test-series/${id}`, form).then((r) => r.data)
  },
  remove: (id) => api.delete(`/test-series/${id}`).then((r) => r.data),
  addExam: (testSeriesId, payload) => api.post(`/test-series/${testSeriesId}/exams`, payload).then((r) => r.data),
  removeExam: (testSeriesId, examId) => api.delete(`/test-series/${testSeriesId}/exams/${examId}`).then((r) => r.data),
}

// Answer Key — uses multipart/form-data (PDF upload) — POST/PUT /api/answerkeys
export const answerKeyService = {
  getAll: () => api.get('/answerkeys').then((r) => r.data),
  getById: (id) => api.get(`/answerkeys/${id}`).then((r) => r.data),
  create: ({ title, link, examId, active, pdf }) => {
    const form = new FormData()
    form.append('title', title)
    if (link) form.append('link', link)
    form.append('examId', examId)
    form.append('active', active ?? true)
    form.append('pdf', pdf)
    return apiUpload.post('/answerkeys', form).then((r) => r.data)
  },
  update: (id, { title, link, examId, active, pdf }) => {
    const form = new FormData()
    form.append('title', title)
    if (link) form.append('link', link)
    form.append('examId', examId)
    form.append('active', active ?? true)
    if (pdf) form.append('pdf', pdf)
    return apiUpload.put(`/answerkeys/${id}`, form).then((r) => r.data)
  },
  remove: (id) => api.delete(`/answerkeys/${id}`).then((r) => r.data),
}

// ---------------- File upload helper ----------------
// Use for image / pdf uploads (gallery photos, download PDFs, result PDFs, etc.)
export const uploadFile = async (file, folder = 'general') => {
  const form = new FormData()
  form.append('file', file)
  form.append('folder', folder)
  
  try {
    const response = await apiUpload.post('/files/upload', form)
    const data = response.data
    
    // Extract URL from various possible response structures
    const url = data?.url || 
                data?.fileUrl || 
                data?.photoUrl || 
                data?.data?.url || 
                data?.data?.fileUrl || 
                data?.message || 
                null
    
    if (!url) {
      console.warn('File upload response did not contain expected URL field:', data)
      throw new Error('File upload succeeded but no URL returned from backend')
    }
    
    return { url, data }
  } catch (error) {
    console.error('File upload error:', error?.response?.data || error?.message || error)
    throw new Error(`File upload failed: ${error?.response?.data?.message || error?.message || 'Unknown error'}`)
  }
}
