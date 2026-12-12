import { ContactMessageSchema, CvRequestFormSchema } from "@mrashidi/types";
import { z } from "zod";

const recaptchaToken = z.string().min(1, "reCAPTCHA token is required").max(4096);

const contactFormAPISchema = ContactMessageSchema.extend({ recaptchaToken });
const resumeRequestAPISchema = CvRequestFormSchema.extend({ recaptchaToken });

export const validateContactFormAPI = (data: unknown) => contactFormAPISchema.parse(data);
export const validateResumeRequestAPI = (data: unknown) => resumeRequestAPISchema.parse(data);
