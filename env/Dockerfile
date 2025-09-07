FROM node:20-slim

RUN apt-get update && apt-get install -y \
    curl \
    git \
    python3 \
    python3-pip \
    build-essential \
    vim \
    && rm -rf /var/lib/apt/lists/*

RUN npm install -g npx

RUN curl -LsSf https://astral.sh/uv/install.sh | sh
ENV PATH="/root/.local/bin:$PATH"

RUN pip install --break-system-packages uvx

WORKDIR /workspace

CMD ["/bin/bash"]