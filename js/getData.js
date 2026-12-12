let API = "./data/bd.json";

export let data;

export const loadApi = async () => {
    const response = await fetch(API);
    data = await response.json();
}