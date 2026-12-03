export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export type UserStatus = 'active' | 'suspended';

export interface AdminUser {
  _id: string;
  name: string;
  email: string;
  role: 'student' | 'teacher' | 'admin';
  status: UserStatus;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type ApplicationStatus = 'pending' | 'approved' | 'rejected' | 'processing';

export interface TeacherApplication {
  _id: string;
  name: string;
  email: string;
  message?: string;
  status: ApplicationStatus;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherProfile {
  _id: string;
  user: AdminUser;
  commissionPercent: number;
  allowedCountryIds: string[];
  allowedSubjectIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface LocalizedName {
  ar: string;
  en: string;
}

export interface CatalogItem {
  _id: string;
  code: string;
  name: LocalizedName;
  countryId?: string;
  curriculumId?: string;
  stageId?: string;
  gradeId?: string;
  createdAt: string;
  updatedAt: string;
}

export type CourseStatus =
  | 'draft'
  | 'pending_review'
  | 'published'
  | 'unpublished'
  | 'archived';

export interface TeacherRef {
  _id: string;
  user: { _id: string; name: string; avatarUrl?: string | null };
}

export interface Course {
  _id: string;
  teacherId: TeacherRef | string;
  title: string;
  description: string;
  // صورة الكورس اختيارية: رابط يدوي أو من باكت R2
  imageUrl?: string | null;
  price: number;
  priceUsd: number;
  countryId: string;
  curriculumId: string;
  gradeId: string;
  subjectId: string;
  status: CourseStatus;
  submittedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
  // تجميع التقييمات المخزّن من الباك — المتوسط = ratingSum / ratingsCount
  ratingSum?: number;
  ratingsCount?: number;
  createdAt: string;
  updatedAt: string;
}

// تقييم طالب كما يرجع من قوائم التقييمات
export interface Rating {
  id: string;
  studentName: string;
  stars: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

// رد قائمة التقييمات (متوسط + عدد + صفحة من التقييمات)
export interface RatingsList {
  average: number;
  count: number;
  ratings: Rating[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

// تقييم الطالب نفسه من GET /ratings/mine
export interface MyRating {
  targetType: 'course' | 'teacher';
  courseId?: string;
  teacherId?: string;
  stars: number;
  comment?: string;
  updatedAt: string;
}

export type LessonVideoStatus = 'awaiting_upload' | 'processing' | 'ready' | 'failed';
export type LessonStatus = 'uploading' | 'published';

export interface Lesson {
  _id: string;
  courseId: string;
  title: string;
  order: number;
  // صورة الدرس المصغّرة اختيارية
  imageUrl?: string | null;
  // قد تكون غير محددة حتى يجهز الفيديو ويحسبها الخادم تلقائيًا
  durationMinutes?: number;
  status: LessonStatus;
  video?: {
    status: LessonVideoStatus;
    // متى أُرسل إشعار جاهزية الفيديو للطلاب — null يعني لم يُرسل بعد
    studentsNotifiedAt?: string | null;
  };
  createdAt: string;
  updatedAt: string;
}

export type OfferStatus = 'pending_review' | 'approved' | 'rejected';

export interface SubjectOffer {
  _id: string;
  teacherId: TeacherRef | string;
  gradeId: CatalogItem | string;
  subjectId: CatalogItem | string;
  price: number;
  status: OfferStatus;
  submittedAt?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VideoProvider {
  id: string;
  name: string;
  credentials: { key: string; label: string }[];
}

export interface VideoSettings {
  configured: boolean;
  provider: { id: string; name: string } | null;
  credentials: { key: string; configured: boolean }[];
  updatedAt?: string;
}

export type SubscriptionStatus = 'active' | 'cancelled' | 'pending_payment';

// مرجع المدرس المعبأ مع الكورس (الاشتراكات): يحمل اسم المدرس عبر user
export interface SubscriptionTeacherRef {
  _id: string;
  user?: { name: string } | null;
}

export interface SubscriptionCourseRef {
  _id: string;
  title: string;
  imageUrl?: string | null;
  teacherId: string | SubscriptionTeacherRef;
  price: number;
  subjectId: string;
  status: CourseStatus;
  // تجميع التقييمات المخزّن ضمن ملخص الكورس لعرض المتوسط على بطاقة «كورساتي»
  ratingSum?: number;
  ratingsCount?: number;
}

export interface Subscription {
  _id: string;
  studentId: string | AdminUser;
  courseId: SubscriptionCourseRef | string;
  status: SubscriptionStatus;
  activationMethod: 'manual' | 'payment';
  activatedBy?: string;
  activatedAt?: string;
  cancelledBy?: string;
  cancelledAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LearnerLesson {
  _id: string;
  title: string;
  order: number;
  // صورة الدرس المصغّرة اختيارية
  imageUrl?: string | null;
  // تظهر بعد جاهزية الفيديو وحساب المدة على الخادم
  durationMinutes?: number;
  completed: boolean;
  completedAt: string | null;
  unlocked: boolean;
}

export interface CourseProgressSummary {
  totalLessons: number;
  completedLessons: number;
  completionPercent: number;
  nextLessonId: string | null;
}

export interface CourseLessonsResponse {
  course: { _id: string; title: string };
  lessons: LearnerLesson[];
  summary: CourseProgressSummary;
}

export interface LessonPlayback {
  type: 'iframe' | 'hls';
  url: string;
  expiresAt: string | null;
}

export interface PaymentMethodDef {
  id: string;
  name: string;
  liveOnly?: boolean;
  refunds?: boolean;
}

export interface PaymentProviderDef {
  id: string;
  name: string;
  currencies: string[];
  methods: PaymentMethodDef[];
  credentials: { key: string; label: string }[];
  webhookUrl: string | null;
}

export interface FeeRule {
  method: string;
  currency: string;
  percentBps: number;
  fixedMinor: number;
}

export interface PaymentGatewayConfig {
  id: string;
  name: string;
  enabled: boolean;
  configuredCredentials: string[];
  methods: string[];
  currencies: string[];
  feeRules: FeeRule[];
  webhookUrl: string | null;
  updatedAt: string | null;
}

export interface PublicPaymentMethod {
  id: string;
  name: string;
}

export interface PublicPaymentGateway {
  id: string;
  name: string;
  methods: PublicPaymentMethod[];
  currencies: string[];
}

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';

export interface Payment {
  _id: string;
  provider: string;
  method: string;
  currency: string;
  amountMinor: number;
  commissionMinor: number;
  gatewayFeeMinor: number;
  teacherNetMinor: number;
  platformNetMinor: number;
  status: PaymentStatus;
  // في قوائم الأدمن يصلان populated (عنوان الكورس، اسم الطالب وبريده)
  courseId?: string | { _id?: string; title?: string };
  studentId?: string | { _id?: string; name?: string; email?: string };
  createdAt?: string;
  updatedAt?: string;
}

export type SettlementStatus = string;

export interface Settlement {
  _id: string;
  teacherId: string;
  grossMinor: number;
  commissionMinor: number;
  gatewayFeeMinor: number;
  teacherNetMinor: number;
  platformNetMinor: number;
  currency: string;
  status: SettlementStatus;
  createdAt?: string;
  updatedAt?: string;
}

// ===== الإشعارات =====
// سمّينا النوع AppNotification مش Notification عشان مايتعارضش مع نوع
// Notification المدمج في المتصفح (Web Notifications API).
export type NotificationType =
  | 'teacher_application.submitted'
  | 'teacher_application.approved'
  | 'teacher_application.rejected'
  | 'course.submitted'
  | 'course.published'
  | 'course.rejected'
  | 'payment.paid'
  | 'payment.failed'
  | 'payment.refunded'
  | 'user.registered'
  | 'live_session.booked'
  | 'live_session.cancelled'
  | 'live_session.started';

// مفاتيح data بتختلف حسب نوع الإشعار (التفاصيل في docs/NOTIFICATIONS.md في الباك اند)
export interface NotificationData {
  courseId?: string;
  applicationId?: string;
  paymentId?: string;
  userId?: string;
  sessionId?: string;
  role?: 'student' | 'teacher' | 'admin';
  reviewNote?: string;
}

// شكل الإشعار زي ما السيرفر بيرجعه في REST وفي حدث notification:new
export interface AppNotification {
  _id: string;
  user: string;
  type: NotificationType;
  title: string;
  body: string;
  data: NotificationData;
  // null معناها الإشعار لسه متقرأش
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationsResult {
  notifications: AppNotification[];
  pagination: Pagination;
}

// ===== الحصص اللايف =====
// حالة الحصة زي ما الباك اند بيحددها (live بتتحدث تلقائيًا من Zoom)
export type LiveSessionStatus = 'scheduled' | 'live' | 'ended' | 'cancelled';

// الحصة بشكلها العام (بدون رقم الاجتماع أو كلمة السر — دول مابيطلعوش إلا وقت الدخول)
export interface LiveSession {
  id: string;
  courseId: string;
  topic: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  capacity: number;
  bookedCount: number;
  status: LiveSessionStatus;
  joinWindowMinutes: number;
  // متى أُرسل إشعار "حصة جديدة" للطلاب — null يعني لم يُرسل بعد
  studentsNotifiedAt?: string | null;
  // بيرجع في قائمة الطالب بس
  isBooked?: boolean;
}

// حجز الطالب مع بيانات الحصة الأساسية (sessionId بيرجع متعبّي populated)
export interface LiveBooking {
  _id: string;
  status: 'booked' | 'cancelled';
  sessionId: {
    _id: string;
    topic: string;
    startsAt: string;
    endsAt: string;
    status: LiveSessionStatus;
    courseId: string;
  } | null;
}

// بيانات دخول Zoom اللي بيرجعها الباك اند وقت البدء (مدرس) أو الانضمام (طالب).
// zak موجود عند المدرس بس (هو اللي بيخليه مضيف).
export interface ZoomJoinCredentials {
  signature: string;
  meetingNumber: string;
  password: string;
  userName: string;
  zak?: string;
}

// وضع الاستضافة: حساب Zoom لكل مدرس (يحتاج ترقية الخطة) أو مضيف مشترك للمالك (الخطة الحالية)
export type HostMode = 'per_teacher' | 'shared';

// إعدادات مزود البث للأدمن (القيم السرية بترجع مقنّعة، مش حقيقية)
export interface StreamingSettings {
  configured: boolean;
  provider: { id: string; name: string };
  enabled: boolean;
  maxConcurrent: number | null;
  hostMode: HostMode;
  sharedHostEmail: string | null;
  credentials: { key: string; configured: boolean; maskedValue?: string }[];
  updatedAt?: string;
}

// خلية واحدة في تقويم المواعيد: free=false يعني محجوز/مقفول
export interface AvailabilitySlot {
  start: string; // ISO UTC
  free: boolean;
}

// يوم في تقويم المواعيد (بتوقيت القاهرة من الباك اند)
export interface AvailabilityDay {
  date: string; // YYYY-MM-DD
  slots: AvailabilitySlot[];
}

// رد endpoint التقويم
export interface AvailabilityResponse {
  durationMinutes: number;
  maxConcurrent: number;
  // أقصى مدة مسموحة في الوضع الحالي — يقيد بها الفورم حقل المدة
  maxDurationMinutes: number;
  days: AvailabilityDay[];
}

// الحصة في قائمة الأدمن (مع اسم المدرس)
export interface AdminLiveSession extends LiveSession {
  teacherName: string | null;
}

export interface StreamingProvider {
  id: string;
  name: string;
  credentials: { key: string; label: string }[];
}
