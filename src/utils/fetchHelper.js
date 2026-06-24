/**
 * Utility for handling API requests using Fetch
 */

export async function submitForm(endpoint, method = 'POST', formData) {
    try {
        const response = await fetch(endpoint, {
            method: method.toUpperCase(),
            body: formData,
            // Automatically set by browser for FormData:
            // headers: { 'Content-Type': 'multipart/form-data' }
            headers: {
                'Accept': 'application/json'
            }
        });

        const contentType = response.headers.get('content-type');
        let data;

        if (contentType && contentType.includes('application/json')) {
            data = await response.json();
        } else {
            data = await response.text();
        }

        if (!response.ok) {
            throw {
                status: response.status,
                data: data,
                message: data.message || `HTTP error! status: ${response.status}`
            };
        }

        return data;
    } catch (error) {
        throw error;
    }
}
