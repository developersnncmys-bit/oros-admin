import axiosInstance from "@/utils/axiosInstance";

/** GET /reviews — all reviews, paginated. params: { page, limit, productId } */
export const getAllReviews = async (params = {}) => {
    const { data } = await axiosInstance.get("/reviews", { params });
    return data;
};

/** PATCH /reviews/:id/reply — admin saves or updates a reply */
export const replyToReview = async (id, text) => {
    const { data } = await axiosInstance.patch(`/reviews/${id}/reply`, { text });
    return data;
};

/** DELETE /reviews/:id — admin deletes a review */
export const deleteReview = async (id) => {
    const { data } = await axiosInstance.delete(`/reviews/${id}`);
    return data;
};
